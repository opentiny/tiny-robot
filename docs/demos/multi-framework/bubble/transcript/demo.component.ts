import { Component } from '@angular/core'
import { TrBubbleListComponent, TrBubbleProviderComponent, BubbleRenderers } from '@opentiny/tiny-robot-angular'
import '@opentiny/tiny-robot-styles'

@Component({
  selector: 'demo-transcript',
  imports: [TrBubbleListComponent, TrBubbleProviderComponent],
  template: `
    <tr-bubble-provider [errorRenderer]="errorRenderer">
      <tr-bubble-list [messages]="messages" [roleConfigs]="{ user: { placement: 'end' } }" />
    </tr-bubble-provider>
  `,
})
export class Demo {
  readonly errorRenderer = BubbleRenderers.Error
  readonly messages = [
    { role: 'user', content: '请查一下周三的会议。' },
    { role: 'assistant', content: '上午有一次例会。', state: { error: '下午的日程加载失败。' } },
  ]
}
