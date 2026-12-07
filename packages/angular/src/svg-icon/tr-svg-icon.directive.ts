import { Directive, ElementRef, Input, OnChanges, Renderer2, inject } from '@angular/core'
import type { RawSvgIconDescriptor } from '@opentiny/tiny-robot-svgs/raw'

export const RAW_SVG_ICON_BRAND = Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'defs',
  'clippath',
  'mask',
  'lineargradient',
  'radialgradient',
  'stop',
  'title',
  'desc',
  'symbol',
  'use',
])

const UNSAFE_URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction'])

function isSafeSvgAttribute(name: string, value: string): boolean {
  const lowerName = name.toLowerCase()
  if (lowerName.startsWith('on')) {
    return false
  }
  const trimmedValue = value.trim().toLowerCase()
  if (UNSAFE_URL_ATTRS.has(lowerName)) {
    return trimmedValue.startsWith('#')
  }
  if (lowerName === 'style' && /(?:javascript:|vbscript:|expression\s*\()/i.test(value)) {
    return false
  }
  return true
}

function sanitizeSvgTree(node: Element, doc: Document): Element | null {
  const tagName = node.tagName.toLowerCase()
  if (!ALLOWED_SVG_TAGS.has(tagName)) {
    return null
  }
  const clone = doc.createElementNS('http://www.w3.org/2000/svg', node.localName || tagName)
  for (const attr of Array.from(node.attributes)) {
    if (isSafeSvgAttribute(attr.name, attr.value)) {
      clone.setAttribute(attr.name, attr.value)
    }
  }
  for (const child of Array.from(node.children)) {
    const sanitizedChild = sanitizeSvgTree(child, doc)
    if (sanitizedChild) {
      clone.appendChild(sanitizedChild)
    }
  }
  return clone
}

export function isRawSvgIconDescriptor(value: unknown): value is RawSvgIconDescriptor {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Record<PropertyKey, unknown>)[RAW_SVG_ICON_BRAND] === true &&
    typeof (value as RawSvgIconDescriptor).innerHtml === 'string' &&
    typeof (value as RawSvgIconDescriptor).attrs === 'object' &&
    (value as RawSvgIconDescriptor).attrs !== null
  )
}

/**
 * Attribute directive mounted directly on an <svg> element so Angular produces
 * the exact same DOM node structure as Vue and React without extra wrapper elements.
 * Only accepts trusted build-time SVG descriptors and sanitizes SVG nodes/attributes.
 */
@Directive({
  selector: 'svg[trSvgIcon]',
  standalone: true,
})
export class TrSvgIconDirective implements OnChanges {
  @Input({ required: true }) trSvgIcon!: RawSvgIconDescriptor

  private readonly el = inject(ElementRef<SVGSVGElement>)
  private readonly renderer = inject(Renderer2)
  private appliedAttrs: string[] = []

  ngOnChanges(): void {
    const svgEl = this.el.nativeElement
    for (const attr of this.appliedAttrs) {
      this.renderer.removeAttribute(svgEl, attr)
    }
    this.appliedAttrs = []
    svgEl.replaceChildren()

    const descriptor = this.trSvgIcon
    if (!isRawSvgIconDescriptor(descriptor)) {
      return
    }

    for (const [name, value] of Object.entries(descriptor.attrs)) {
      if (typeof value === 'string' && isSafeSvgAttribute(name, value)) {
        this.renderer.setAttribute(svgEl, name, value)
        this.appliedAttrs.push(name)
      }
    }

    const doc = svgEl.ownerDocument
    if (typeof DOMParser !== 'undefined' && descriptor.innerHtml) {
      const parser = new DOMParser()
      const parsed = parser.parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${descriptor.innerHtml}</svg>`,
        'image/svg+xml',
      )
      const root = parsed.documentElement
      if (root && root.tagName.toLowerCase() === 'svg') {
        for (const child of Array.from(root.children)) {
          const sanitized = sanitizeSvgTree(child, doc)
          if (sanitized) {
            svgEl.appendChild(sanitized)
          }
        }
      }
    }
  }
}
