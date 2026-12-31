import { Component, ChangeDetectionStrategy, computed, signal } from '@angular/core'
import {
  TrBubbleComponent,
  TrBubbleListComponent,
  TrBubbleProviderComponent,
  TrBubbleAfterDirective,
  TrBubbleBoxDirective,
  TrBubbleBodyDirective,
  TrBubbleContentDirective,
  TrBubbleContentFooterDirective,
  BubbleRenderers,
  type BubbleMessage,
  type IndexedBubbleEvent,
  type BubbleStateChange,
} from '@opentiny/tiny-robot-angular'
import {
  draftGroups,
  drafts,
  guarded,
  toolResults,
  list,
  parts,
  preview,
  photo,
  illustrated,
  selectParts,
  nextBatch,
} from '../../../bubble-data'

@Component({
  selector: 'demo-bubble-scenario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TrBubbleComponent,
    TrBubbleListComponent,
    TrBubbleProviderComponent,
    TrBubbleAfterDirective,
    TrBubbleBoxDirective,
    TrBubbleBodyDirective,
    TrBubbleContentDirective,
    TrBubbleContentFooterDirective,
  ],
  template: `
    <button data-testid="bubble-host-toggle" (click)="visible.set(!visible())">
      {{ visible() ? 'Close' : 'Open' }} conversation
    </button>
    @if (visible()) {
      <div data-testid="bubble-host-content">
        <section class="demo-card">
          <button (click)="reversed.set(true)">Reorder drafts</button>
          <ng-template trBubbleContent #field let-message="message" let-emit="emit">
            <div>
              <input [attr.aria-label]="message.name" /><button
                (click)="emit({ name: 'confirm', payload: message.name })"
              >
                Confirm {{ message.name }}
              </button>
            </div>
          </ng-template>
          <tr-bubble-list
            data-testid="bubble-drafts"
            [messages]="drafts"
            [groupStrategy]="groupDrafts"
            [roleConfigs]="{ assistant: { fallbackContentRenderer: field } }"
            (bubbleEvent)="record($event)"
          >
            <ng-template trBubbleAfter let-role="role" let-indexes="messageIndexes"
              ><span data-testid="draft-indexes" [attr.data-role]="role">{{ indexes?.join(',') }}</span></ng-template
            >
          </tr-bubble-list>
          <output data-testid="draft-events">{{ events().join(',') }}</output>
        </section>
        <section class="demo-card">
          <button (click)="override.set(false)">Use default rules</button>
          <button (click)="pending.set(false)">Finish parts</button>
          <ng-template trBubbleContent #save let-attrs="attributes" let-emit="emit">
            <button (click)="emit({ name: 'state:update', payload: { key: 'saved', value: true } })">
              Save {{ attrs['label'] }}
            </button>
          </ng-template>
          <tr-bubble-provider
            [contentAttributes]="{ label: 'base' }"
            [errorRenderer]="errorRenderer"
            [contentRendererMatches]="
              override() ? [{ find: first, priority: -2, renderer: save, attributes: { label: 'override' } }] : []
            "
          >
            <tr-bubble-list
              data-testid="bubble-parts"
              [messages]="parts()"
              [groupStrategy]="selectParts"
              contentRenderMode="split"
              (stateChange)="saveChange($event)"
            >
              <ng-template trBubbleContentFooter let-index="contentIndex"
                ><small data-testid="part-footer">{{ index }}</small></ng-template
              >
            </tr-bubble-list>
          </tr-bubble-provider>
          <output data-testid="part-change">{{ change() }}</output>
          <button (click)="step.set(1)">Load preview</button>
          <button (click)="step.set(2)">Retry preview</button>
          <tr-bubble data-testid="bubble-image" [message]="image()" contentRenderMode="split" />
          <tr-bubble [message]="photo" data-testid="photo" />
          <tr-bubble [message]="illustrated" data-testid="illustrated">
            <ng-template trBubbleContentFooter><tr-bubble [message]="photo" data-testid="nested-photo" /></ng-template>
          </tr-bubble>
        </section>
        <section class="demo-card">
          <ng-template trBubbleContent #reminder let-message="message" let-emit="emit">
            <button (click)="emit({ name: 'remind', payload: message.id })">Remind me</button>
          </ng-template>
          <tr-bubble-provider [contentRendererMatches]="[{ find: isReminder, renderer: reminder }]">
            <tr-bubble-list
              data-testid="bubble-list-messages"
              [messages]="list"
              [roleConfigs]="{ internal: { hidden: true }, user: { placement: 'end' } }"
              (bubbleEvent)="remind($event)"
            >
              <ng-template trBubbleContentFooter let-role="role" let-indexes="messageIndexes"
                ><span data-testid="bubble-list-footer">{{ role }}:{{ indexes?.join(',') }}</span></ng-template
              >
            </tr-bubble-list>
          </tr-bubble-provider>
          <output data-testid="bubble-list-event">{{ event() }}</output>
        </section>
        <section class="demo-card">
          <tr-bubble-list
            data-testid="guarded"
            [messages]="guarded"
            fallbackRole="internal"
            [roleConfigs]="{ internal: { hidden: true }, assistant: { fallbackContentRenderer: field } }"
            (bubbleEvent)="event.set($event.messageIndex.toString())"
          />
          <tr-bubble-list data-testid="tool-results" [messages]="toolResults" groupStrategy="consecutive" />
          <tr-bubble-list data-testid="mixed-results" [messages]="toolResults" />
          <tr-bubble-provider [errorRenderer]="errorRenderer">
            <tr-bubble [message]="{ role: 'tool', state: { error: 'Lookup failed' } }" />
          </tr-bubble-provider>
          <tr-bubble [message]="{ role: 'tool' }">
            <ng-template trBubbleContentFooter><small>Lookup complete</small></ng-template>
          </tr-bubble>
          <ng-template #avatar><span>AI</span></ng-template>
          <ng-template trBubbleBox #plain let-body="body"
            ><section><ng-container [trBubbleBody]="body" /></section
          ></ng-template>
          <tr-bubble placement="end" [message]="{ content: 'Outer' }">
            <ng-template trBubbleAfter>
              <tr-bubble [avatar]="avatar" [message]="{ content: 'Custom' }" [fallbackBoxRenderer]="plain" />
            </ng-template>
          </tr-bubble>
        </section>
        <section class="demo-card">
          <button (click)="append()">Append updates</button>
          <button (click)="archive.scrollToBottom()">Go to latest</button>
          <button (click)="appendAndJump(archive)">Append and jump</button>
          <tr-bubble-list
            data-testid="bubble-scroll-live"
            style="height:140px"
            [autoScroll]="true"
            [messages]="messages()"
          />
          <tr-bubble-list data-testid="bubble-scroll-archive" style="height:140px" #archive [messages]="messages()" />
        </section>
      </div>
    }
  `,
})
export class BubbleScenarioComponent {
  readonly visible = signal(true)
  readonly reversed = signal(false)
  readonly pending = signal(true)
  readonly override = signal(true)
  readonly step = signal(0)
  readonly events = signal<string[]>([])
  readonly event = signal('')
  readonly change = signal('')
  readonly guarded = guarded
  readonly toolResults = toolResults
  readonly drafts = drafts
  readonly list = list
  readonly errorRenderer = BubbleRenderers.Error
  readonly parts = computed(() => parts(this.pending()))
  readonly photo = photo
  readonly illustrated = illustrated
  readonly image = computed(() => preview(this.step()))
  readonly transcript = signal('Update\n'.repeat(16))
  readonly messages = computed(() => [{ role: 'assistant', content: this.transcript() }])
  readonly selectParts = selectParts
  readonly groupDrafts = (items: BubbleMessage[]) => draftGroups(items, this.reversed())
  readonly first = (_: unknown, __: unknown, index: number) => index === 0
  readonly isReminder = (_: unknown, item: { type: string }) => item.type === 'reminder'
  async appendAndJump(archive: TrBubbleListComponent) {
    const batch = await nextBatch()
    this.transcript.update((text) => text + batch)
    await archive.scrollToBottom()
  }
  append() {
    this.transcript.update((text) => text + 'Next update\n'.repeat(4))
  }
  record({ payload, messageIndex }: IndexedBubbleEvent) {
    this.events.update((events) => [...events, [payload, messageIndex].join(':')])
  }
  saveChange({ key, value, messageIndex, contentIndex }: BubbleStateChange) {
    this.change.set([key, value, messageIndex, contentIndex].join(':'))
  }
  remind({ name, payload, messageIndex, contentIndex }: IndexedBubbleEvent) {
    this.event.set([name, payload, messageIndex, contentIndex].join(':'))
  }
}
