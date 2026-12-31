import { Component, ChangeDetectionStrategy, input } from '@angular/core'
import {
  TrBubbleComponent,
  TrBubbleListComponent,
  TrBubbleProviderComponent,
  BubbleRenderers,
} from '@opentiny/tiny-robot-angular'
import { MOCK_AVATAR_USER, MOCK_AVATAR_AI, MOCK_BUBBLE_BASIC, mixedMessages } from '../../../bubble-data'

@Component({
  selector: 'demo-bubble-visual',
  imports: [TrBubbleComponent, TrBubbleListComponent, TrBubbleProviderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:contents' },
  template: ` <ng-template #ai
      ><img [src]="aiSrc" alt="AI" style="width:32px;height:32px;border-radius:50%"
    /></ng-template>
    <ng-template #user><img [src]="userSrc" alt="User" style="width:32px;height:32px;border-radius:50%" /></ng-template>
    <section class="visual-stage-box">
      <tr-bubble-provider [errorRenderer]="errorRenderer">
        @switch (scenario()) {
          @case ('basic-roles') {
            <tr-bubble-list [messages]="basic" />
          }
          @case ('mixed-roles') {
            <tr-bubble-list
              [messages]="mixed"
              [roleConfigs]="{ user: { placement: 'end', avatar: user }, assistant: { avatar: ai } }"
              contentRenderMode="split"
            />
          }
          @case ('loading-error') {
            <div class="visual-stage-stack">
              <tr-bubble [avatar]="ai" [message]="{ role: 'assistant', loading: true, content: '' }" />
              <tr-bubble
                [avatar]="ai"
                [message]="{
                  role: 'assistant',
                  content: '',
                  state: { error: { message: '模型响应超时，请稍后重试。', code: 'ERR_TIMEOUT' } },
                }"
              />
            </div>
          }
        }
      </tr-bubble-provider>
    </section>`,
})
export class BubbleVisualComponent {
  readonly scenario = input.required<string>()
  readonly aiSrc = MOCK_AVATAR_AI
  readonly userSrc = MOCK_AVATAR_USER
  readonly basic = MOCK_BUBBLE_BASIC
  readonly mixed = mixedMessages
  readonly errorRenderer = BubbleRenderers.Error
}
