import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  type Injector,
  type TemplateRef,
} from '@angular/core'
import {
  bubbleErrorText,
  bubbleImageUrl,
  createIndexedBubbleEmitter,
  hasBubbleMessageError,
  isBubbleToolResultGroup,
  resolveBasicBubbleContent,
  resolveBubbleBoxRenderer,
  resolveBubbleFrames,
  type BubbleContentResolver,
  type BubbleMessageGroup,
  type BubbleViewSlot,
  type BubbleStateChange,
  type IndexedBubbleEvent,
} from '@opentiny/tiny-robot-core/bubble'
import { IconLoading } from '@opentiny/tiny-robot-svgs/raw'
import { TrSvgIconDirective } from '../svg-icon/tr-svg-icon.directive'
import { TrBubbleProviderComponent, defaults } from './provider'
import { BubbleAttributesDirective, BubbleImage, LoadingMatch, createLoadingGroup } from './rendering'
import type { BubbleBody, BubbleContentContext, BubbleMessage, BubbleRoleConfig } from './types'

export interface ViewOptions {
  outletInjector: Injector
  resolver?: BubbleContentResolver<BubbleMessage>
  mode: 'single' | 'split'
  prefix?: TemplateRef<BubbleViewSlot>
  suffix?: TemplateRef<BubbleViewSlot>
  after?: TemplateRef<BubbleViewSlot>
  footer?: TemplateRef<BubbleViewSlot>
  store: Record<string, unknown>
  onEvent: (event: IndexedBubbleEvent) => void
  onChange: (change: BubbleStateChange) => void
}

interface Position {
  message: BubbleMessage
  messageIndex: number
  contentIndex: number
  scope: TrBubbleProviderComponent | null
}

@Component({
  selector: 'div[trBubbleView]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, TrSvgIconDirective, LoadingMatch, BubbleImage, BubbleAttributesDirective],
  host: {
    class: 'tr-bubble',
    '[class.tr-bubble--tool-only]': 'toolOnly()',
    '[attr.data-role]': 'group().role',
    '[attr.data-placement]': 'placement()',
    '[style.display]': "config()?.hidden || !group().messages.length ? 'none' : null",
  },
  templateUrl: './bubble-view.component.html',
})
export class BubbleView {
  readonly group = input.required<BubbleMessageGroup<BubbleMessage>>()
  protected readonly toolOnly = computed(() => isBubbleToolResultGroup(this.group().messages))
  protected readonly slot = computed<BubbleViewSlot>(() => this.group())
  readonly config = input<BubbleRoleConfig>()
  readonly options = input.required<ViewOptions>()
  protected readonly placement = computed(() => this.config()?.placement ?? 'start')
  protected readonly shape = computed(() => this.config()?.shape ?? 'corner')
  protected readonly provider = inject(TrBubbleProviderComponent, { optional: true })
  protected readonly error = computed(() => this.provider?.errorRenderer())
  protected readonly loadingIcon = IconLoading
  protected readonly errorText = bubbleErrorText
  protected readonly imageUrl = bubbleImageUrl
  protected readonly hasError = hasBubbleMessageError

  protected readonly frames = computed(() => {
    const { messages } = this.group()
    const { mode, resolver } = this.options()
    return resolveBubbleFrames(messages, mode, resolver).map((frame) => ({
      ...frame,
      ...resolveBubbleBoxRenderer(messages, frame.contentIndex, {
        matches: this.provider?.box() ?? defaults.box,
        attributes: this.provider?.boxAttributes(),
        propFallback: this.config()?.fallbackBoxRenderer,
        providerFallback: this.provider?.fallbackBoxRenderer(),
        defaultFallback: 'box' as const,
        resolveContent: resolver,
      }),
    }))
  })
  protected readonly loadingGroups = computed(() =>
    this.frames()[0].parts.map((part) => (part.groupLoading ? createLoadingGroup() : undefined)),
  )

  protected resolve(position: Position, template: BubbleBody['template']) {
    const { message, contentIndex, messageIndex, scope } = position
    const options = this.options()
    const match = resolveBasicBubbleContent(message, contentIndex, {
      matches: scope?.content() ?? defaults.content,
      attributes: scope?.contentAttributes(),
      propFallback: this.config()?.fallbackContentRenderer,
      providerFallback: scope?.fallbackContentRenderer(),
      defaultFallback: 'text' as const,
      resolveContent: options.resolver,
    })
    if (!match) return
    const { content, renderer, attributes = {} } = match
    const context: BubbleContentContext = {
      message,
      contentIndex,
      content,
      attributes,
      store: options.store,
      emit: createIndexedBubbleEmitter(this.group(), messageIndex, contentIndex, options.onEvent, options.onChange),
      renderContent: (next) => ({ template, context: { ...position, message: next } }),
    }
    return { renderer, context, text: content.type === 'text' ? String(content.text) : '' }
  }
}
