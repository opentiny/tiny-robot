import { Directive, TemplateRef, inject } from '@angular/core'

export interface AngularLayoutAsideToggleTemplateContext {
  $implicit: boolean
  isOpen: boolean
}

@Directive({
  selector: 'ng-template[trLayoutAsideToggle]',
})
export class TrLayoutAsideToggleTemplateDirective {
  readonly templateRef = inject(TemplateRef<AngularLayoutAsideToggleTemplateContext>)

  static ngTemplateContextGuard(
    _dir: TrLayoutAsideToggleTemplateDirective,
    _ctx: unknown,
  ): _ctx is AngularLayoutAsideToggleTemplateContext {
    return true
  }
}
