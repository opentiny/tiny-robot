import { Directive, inject, TemplateRef } from '@angular/core'
import type { AnchorItemContext, AnchorMarkerContext, AnchorSearchContext } from '@opentiny/tiny-robot-core/anchor'

@Directive({ selector: 'ng-template[trAnchorItem]' })
export class TrAnchorItemDirective {
  readonly template = inject<TemplateRef<AnchorItemContext>>(TemplateRef)

  static ngTemplateContextGuard(_: TrAnchorItemDirective, _context: unknown): _context is AnchorItemContext {
    return true
  }
}

@Directive({ selector: 'ng-template[trAnchorMarker]' })
export class TrAnchorMarkerDirective {
  readonly template = inject<TemplateRef<AnchorMarkerContext>>(TemplateRef)

  static ngTemplateContextGuard(_: TrAnchorMarkerDirective, _context: unknown): _context is AnchorMarkerContext {
    return true
  }
}

@Directive({ selector: 'ng-template[trAnchorSearch]' })
export class TrAnchorSearchDirective {
  readonly template = inject<TemplateRef<AnchorSearchContext>>(TemplateRef)

  static ngTemplateContextGuard(_: TrAnchorSearchDirective, _context: unknown): _context is AnchorSearchContext {
    return true
  }
}

@Directive({ selector: 'ng-template[trAnchorEmpty]' })
export class TrAnchorEmptyDirective {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef)
}
