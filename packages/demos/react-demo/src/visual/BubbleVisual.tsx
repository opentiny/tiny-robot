import { Bubble, BubbleList, BubbleProvider, BubbleRenderers } from '@opentiny/tiny-robot-react'
import { MOCK_AVATAR_USER, MOCK_AVATAR_AI, MOCK_BUBBLE_BASIC, mixedMessages } from '../../../bubble-data'

const avatar = (src: string, alt: string) => (
  <img src={src} alt={alt} style={{ width: 32, height: 32, borderRadius: '50%' }} />
)
const ai = avatar(MOCK_AVATAR_AI, 'AI')
export function BubbleVisual({ scenario }: { scenario: string }) {
  return (
    <section className="visual-stage-box">
      <BubbleProvider errorRenderer={BubbleRenderers.Error}>
        {scenario === 'basic-roles' ? (
          <BubbleList messages={MOCK_BUBBLE_BASIC} />
        ) : scenario === 'mixed-roles' ? (
          <BubbleList
            messages={mixedMessages}
            roleConfigs={{
              user: { placement: 'end', avatar: avatar(MOCK_AVATAR_USER, 'User') },
              assistant: { avatar: ai },
            }}
            contentRenderMode="split"
          />
        ) : (
          <div className="visual-stage-stack">
            <Bubble avatar={ai} message={{ role: 'assistant', loading: true, content: '' }} />
            <Bubble
              avatar={ai}
              message={{
                role: 'assistant',
                content: '',
                state: { error: { message: '模型响应超时，请稍后重试。', code: 'ERR_TIMEOUT' } },
              }}
            />
          </div>
        )}
      </BubbleProvider>
    </section>
  )
}
