import { Directive, ElementRef, Renderer2, effect, inject, input } from '@angular/core'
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
  'pattern',
  'image',
  'lineargradient',
  'radialgradient',
  'stop',
  'filter',
  'feblend',
  'fecolormatrix',
  'fecomposite',
  'feflood',
  'fegaussianblur',
  'feoffset',
  'animate',
  'animatetransform',
  'title',
  'desc',
  'symbol',
  'use',
])

const UNSAFE_URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction'])
const SAFE_ANIMATE_ATTR_NAMES = new Set([
  'transform',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'width',
  'height',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'stroke-dashoffset',
])
const SAFE_FRAGMENT_REF_PATTERN = /^#[A-Za-z_][\w:.-]*$/
const SAFE_RASTER_DATA_URL_PATTERN = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i
const SAFE_LOCAL_URL_CALL_PATTERN = /^url\(\s*(?:#[A-Za-z_][\w:.-]*|(['"])#[A-Za-z_][\w:.-]*\1)\s*\)$/i
const DANGEROUS_SCHEME_PATTERN = /(?:javascript:|vbscript:|expression\s*\(|@import)/i

function hasOnlyLocalUrlCalls(value: string): boolean {
  if (/\\/.test(value)) {
    return false
  }
  const compact = value.replace(/[\u0000-\u001f\u007f]+/g, '')
  if (DANGEROUS_SCHEME_PATTERN.test(compact.replace(/\s+/g, ''))) {
    return false
  }
  if (!/url\s*\(/i.test(compact)) {
    return true
  }

  let cursor = 0
  while (cursor < compact.length) {
    const rest = compact.slice(cursor)
    const match = /url\s*\(/i.exec(rest)
    if (!match) {
      break
    }
    const start = cursor + match.index
    const closeIdx = compact.indexOf(')', start)
    if (closeIdx === -1) {
      return false
    }
    const urlCall = compact.slice(start, closeIdx + 1)
    if (!SAFE_LOCAL_URL_CALL_PATTERN.test(urlCall)) {
      return false
    }
    cursor = closeIdx + 1
  }
  return true
}

function isSafeSvgAttribute(tagName: string, name: string, value: string): boolean {
  const lowerTag = tagName.toLowerCase()
  const lowerName = name.toLowerCase()
  if (lowerName.startsWith('on')) {
    return false
  }

  const trimmedValue = value.trim()
  if (UNSAFE_URL_ATTRS.has(lowerName)) {
    if (SAFE_FRAGMENT_REF_PATTERN.test(trimmedValue)) {
      return true
    }
    if (lowerTag === 'image' && (lowerName === 'href' || lowerName === 'xlink:href')) {
      return SAFE_RASTER_DATA_URL_PATTERN.test(trimmedValue)
    }
    return false
  }

  if (lowerName === 'attributename' && (lowerTag === 'animate' || lowerTag === 'animatetransform')) {
    return SAFE_ANIMATE_ATTR_NAMES.has(trimmedValue.toLowerCase())
  }

  return hasOnlyLocalUrlCalls(trimmedValue)
}

function sanitizeSvgTree(node: Element, doc: Document): Element | null {
  const tagName = node.tagName.toLowerCase()
  if (!ALLOWED_SVG_TAGS.has(tagName)) {
    return null
  }
  if (tagName === 'animate' || tagName === 'animatetransform') {
    const attrName = node.getAttribute('attributeName')?.trim().toLowerCase() ?? ''
    if (!SAFE_ANIMATE_ATTR_NAMES.has(attrName)) {
      return null
    }
  }
  const clone = doc.createElementNS('http://www.w3.org/2000/svg', node.localName || tagName)
  for (const attr of Array.from(node.attributes)) {
    if (isSafeSvgAttribute(tagName, attr.name, attr.value)) {
      if (attr.namespaceURI) {
        clone.setAttributeNS(attr.namespaceURI, attr.name, attr.value)
      } else {
        clone.setAttribute(attr.name, attr.value)
      }
    }
  }
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) {
      if (child.textContent) {
        clone.appendChild(doc.createTextNode(child.textContent))
      }
      continue
    }
    if (child.nodeType === 1) {
      const sanitizedChild = sanitizeSvgTree(child as Element, doc)
      if (sanitizedChild) {
        clone.appendChild(sanitizedChild)
      }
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
})
export class TrSvgIconDirective {
  readonly trSvgIcon = input.required<RawSvgIconDescriptor>()

  private readonly el = inject(ElementRef<SVGSVGElement>)
  private readonly renderer = inject(Renderer2)
  private appliedAttrs: string[] = []
  private static readonly styleRegistry = new WeakMap<
    Document | ShadowRoot,
    { styleEl: HTMLStyleElement; rules: Map<string, string>; nextId: number }
  >()

  constructor() {
    effect(() => {
      this.renderIcon(this.trSvgIcon())
    })
  }

  private applyDefaultStyleRule(svgEl: SVGSVGElement, rawStyle: string): void {
    const declarations: string[] = []
    for (const declaration of rawStyle.split(';')) {
      const colonIdx = declaration.indexOf(':')
      if (colonIdx === -1) continue
      const prop = declaration.slice(0, colonIdx).trim()
      const propVal = declaration.slice(colonIdx + 1).trim()
      if (!/^[a-z-]+$/i.test(prop) || !propVal || /[{}<>]|\/\*|\*\//.test(propVal)) continue
      declarations.push(`${prop}:${propVal}`)
    }
    if (declarations.length === 0) return

    const cssBody = declarations.join(';')
    const doc = svgEl.ownerDocument
    const rootNode = typeof svgEl.getRootNode === 'function' ? svgEl.getRootNode() : doc
    const isShadowRoot = rootNode !== null && rootNode.nodeType === 11 && 'host' in rootNode
    const container: Document | ShadowRoot = isShadowRoot ? (rootNode as ShadowRoot) : doc

    let entry = TrSvgIconDirective.styleRegistry.get(container)
    if (!entry) {
      const styleEl = doc.createElement('style')
      styleEl.setAttribute('data-tr-svg-icon-defaults', '')
      const target =
        container.nodeType === 9
          ? ((container as Document).head ?? (container as Document).documentElement)
          : (container as ShadowRoot)
      target?.prepend(styleEl)
      entry = { styleEl, rules: new Map(), nextId: 1 }
      TrSvgIconDirective.styleRegistry.set(container, entry)
    }

    let styleId = entry.rules.get(cssBody)
    if (!styleId) {
      styleId = `s${entry.nextId++}`
      entry.rules.set(cssBody, styleId)
      entry.styleEl.textContent = `${entry.styleEl.textContent ?? ''}:where([data-tr-svg-style="${styleId}"]){${cssBody}}\n`
    }

    // Apply via zero-specificity :where([data-tr-svg-style=...]) cascade so host inline styles
    // and [style.*] bindings always take precedence and are never clobbered on icon switch.
    this.renderer.setAttribute(svgEl, 'data-tr-svg-style', styleId)
    this.appliedAttrs.push('data-tr-svg-style')
  }

  private renderIcon(descriptor: RawSvgIconDescriptor): void {
    const svgEl = this.el.nativeElement
    for (const attr of this.appliedAttrs) {
      this.renderer.removeAttribute(svgEl, attr)
    }
    this.appliedAttrs = []
    svgEl.replaceChildren()

    if (!isRawSvgIconDescriptor(descriptor)) {
      return
    }

    for (const [name, value] of Object.entries(descriptor.attrs)) {
      if (typeof value === 'string' && isSafeSvgAttribute('svg', name, value)) {
        if (name.toLowerCase() === 'style') {
          this.applyDefaultStyleRule(svgEl, value)
          continue
        }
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
        for (const child of Array.from(root.childNodes)) {
          if (child.nodeType === 3) {
            if (child.textContent) {
              svgEl.appendChild(doc.createTextNode(child.textContent))
            }
            continue
          }
          if (child.nodeType === 1) {
            const sanitized = sanitizeSvgTree(child as Element, doc)
            if (sanitized) {
              svgEl.appendChild(sanitized)
            }
          }
        }
      }
    }
  }
}
