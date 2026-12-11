import { Directive, TemplateRef, inject } from '@angular/core'
import type {
  AngularModelSelectorEmptyTemplateContext,
  AngularModelSelectorFooterTemplateContext,
  AngularModelSelectorHeaderTemplateContext,
  AngularModelSelectorItemTemplateContext,
  AngularModelSelectorTriggerTemplateContext,
} from './types'

@Directive({
  selector: 'ng-template[trModelSelectorTrigger]',
})
export class TrModelSelectorTriggerDirective {
  readonly templateRef = inject(TemplateRef<AngularModelSelectorTriggerTemplateContext>)

  static ngTemplateContextGuard(
    _dir: TrModelSelectorTriggerDirective,
    _ctx: unknown,
  ): _ctx is AngularModelSelectorTriggerTemplateContext {
    return true
  }
}

@Directive({
  selector: 'ng-template[trModelSelectorItem]',
})
export class TrModelSelectorItemDirective {
  readonly templateRef = inject(TemplateRef<AngularModelSelectorItemTemplateContext>)

  static ngTemplateContextGuard(
    _dir: TrModelSelectorItemDirective,
    _ctx: unknown,
  ): _ctx is AngularModelSelectorItemTemplateContext {
    return true
  }
}

@Directive({
  selector: 'ng-template[trModelSelectorEmpty]',
})
export class TrModelSelectorEmptyDirective {
  readonly templateRef = inject(TemplateRef<AngularModelSelectorEmptyTemplateContext>)

  static ngTemplateContextGuard(
    _dir: TrModelSelectorEmptyDirective,
    _ctx: unknown,
  ): _ctx is AngularModelSelectorEmptyTemplateContext {
    return true
  }
}

@Directive({
  selector: 'ng-template[trModelSelectorHeader]',
})
export class TrModelSelectorHeaderDirective {
  readonly templateRef = inject(TemplateRef<AngularModelSelectorHeaderTemplateContext>)

  static ngTemplateContextGuard(
    _dir: TrModelSelectorHeaderDirective,
    _ctx: unknown,
  ): _ctx is AngularModelSelectorHeaderTemplateContext {
    return true
  }
}

@Directive({
  selector: 'ng-template[trModelSelectorFooter]',
})
export class TrModelSelectorFooterDirective {
  readonly templateRef = inject(TemplateRef<AngularModelSelectorFooterTemplateContext>)

  static ngTemplateContextGuard(
    _dir: TrModelSelectorFooterDirective,
    _ctx: unknown,
  ): _ctx is AngularModelSelectorFooterTemplateContext {
    return true
  }
}
