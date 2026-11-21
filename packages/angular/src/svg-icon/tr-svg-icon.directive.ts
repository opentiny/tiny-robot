import { Directive, ElementRef, Input, OnChanges, Renderer2, inject } from '@angular/core'
import type { RawSvgIconDescriptor } from '@opentiny/tiny-robot-svgs/raw'

/**
 * Attribute directive mounted directly on an <svg> element so Angular produces
 * the exact same DOM node structure as Vue and React without extra wrapper elements.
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

    const descriptor = this.trSvgIcon
    if (!descriptor) {
      svgEl.innerHTML = ''
      return
    }

    for (const [name, value] of Object.entries(descriptor.attrs)) {
      this.renderer.setAttribute(svgEl, name, value)
      this.appliedAttrs.push(name)
    }

    svgEl.innerHTML = descriptor.innerHtml
  }
}
