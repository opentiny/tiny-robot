import { Directive, inject, TemplateRef } from '@angular/core'
import type { BubbleViewSlot } from '@opentiny/tiny-robot-core/bubble'
import type { BubbleBoxContext, BubbleContentContext, BubbleErrorContext } from './types'

@Directive({ selector: 'ng-template[trBubblePrefix]' })
export class TrBubblePrefixDirective {
  readonly template = inject<TemplateRef<BubbleViewSlot>>(TemplateRef)
  static ngTemplateContextGuard(_: TrBubblePrefixDirective, _context: unknown): _context is BubbleViewSlot {
    return true
  }
}

@Directive({ selector: 'ng-template[trBubbleSuffix]' })
export class TrBubbleSuffixDirective {
  readonly template = inject<TemplateRef<BubbleViewSlot>>(TemplateRef)
  static ngTemplateContextGuard(_: TrBubbleSuffixDirective, _context: unknown): _context is BubbleViewSlot {
    return true
  }
}

@Directive({ selector: 'ng-template[trBubbleAfter]' })
export class TrBubbleAfterDirective {
  readonly template = inject<TemplateRef<BubbleViewSlot>>(TemplateRef)
  static ngTemplateContextGuard(_: TrBubbleAfterDirective, _context: unknown): _context is BubbleViewSlot {
    return true
  }
}

@Directive({ selector: 'ng-template[trBubbleContentFooter]' })
export class TrBubbleContentFooterDirective {
  readonly template = inject<TemplateRef<BubbleViewSlot>>(TemplateRef)
  static ngTemplateContextGuard(_: TrBubbleContentFooterDirective, _context: unknown): _context is BubbleViewSlot {
    return true
  }
}

@Directive({ selector: 'ng-template[trBubbleBox]' })
export class TrBubbleBoxDirective {
  readonly template = inject<TemplateRef<BubbleBoxContext>>(TemplateRef)
  static ngTemplateContextGuard(_: TrBubbleBoxDirective, _context: unknown): _context is BubbleBoxContext {
    return true
  }
}

@Directive({ selector: 'ng-template[trBubbleContent]' })
export class TrBubbleContentDirective {
  readonly template = inject<TemplateRef<BubbleContentContext>>(TemplateRef)
  static ngTemplateContextGuard(_: TrBubbleContentDirective, _context: unknown): _context is BubbleContentContext {
    return true
  }
}

@Directive({ selector: 'ng-template[trBubbleError]' })
export class TrBubbleErrorDirective {
  readonly template = inject<TemplateRef<BubbleErrorContext>>(TemplateRef)
  static ngTemplateContextGuard(_: TrBubbleErrorDirective, _context: unknown): _context is BubbleErrorContext {
    return true
  }
}
