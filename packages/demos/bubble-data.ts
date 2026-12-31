export const svgDataUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`

export const MOCK_AVATAR_AI = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="16" fill="#1476ff"/><text x="16" y="21" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#ffffff">AI</text></svg>',
)

export const MOCK_AVATAR_USER = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="16" fill="#595959"/><text x="16" y="21" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#ffffff">U</text></svg>',
)

export const MOCK_PREVIEW_IMAGE = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120" viewBox="0 0 160 120"><rect width="160" height="120" fill="#deecff"/><circle cx="52" cy="44" r="18" fill="#1476ff"/><path d="M16 104 L68 58 L104 88 L124 72 L146 104 Z" fill="#5291ff"/></svg>',
)

export const MOCK_BUBBLE_BASIC = [
  {
    id: 'msg-user-1',
    role: 'user',
    content: '请帮我列出多框架组件迁移前必须完成的三项验证准备。',
  },
  {
    id: 'msg-ai-1',
    role: 'assistant',
    content:
      '迁移前建议先完成：1) 冻结既有 Vue 行为与类型基线；2) 在固定 Linux 环境锁定视觉基线；3) 校验共享样式包 Token 对称性与文本对比度。',
  },
]

export const mixedMessages = [
  { role: 'user', content: '请预览封面和标题。' },
  {
    role: 'assistant',
    content: [
      { type: 'image_url', image_url: { url: MOCK_PREVIEW_IMAGE }, text: '封面预览' },
      { type: 'text', text: '春季旅行指南' },
    ],
  },
]
export const list = [
  { role: 'user', content: 'Schedule a call' },
  { role: 'assistant', content: 'Tomorrow' },
  { id: 'follow-up', role: 'assistant', content: [{ type: 'text', text: 'At noon' }, { type: 'reminder' }] },
  { role: 'internal', content: 'Internal note' },
  { role: 'user', content: 'Thanks' },
]

export function parts(loading: boolean) {
  return [
    {},
    {},
    {
      role: 'assistant',
      loading,
      state: { error: 0 },
      content: ['Alpha', 'Beta', 'Gamma'].map((text) => ({ type: 'text', text })),
    },
  ]
}
export function selectParts<M>(messages: M[]) {
  return [{ role: 'assistant', messages: [messages[2]], messageIndexes: [2] }]
}
export function preview(step: number) {
  return {
    role: 'assistant',
    loading: step === 0,
    content: [
      { type: 'image_url', image_url: step === 2 ? MOCK_PREVIEW_IMAGE : 'data:image/png;base64,AAAA', text: 'Preview' },
      { type: 'text', text: 'Caption' },
    ],
  }
}

export const photo = { content: [{ type: 'image_url', image_url: MOCK_PREVIEW_IMAGE, text: 'Cover' }] }
export const illustrated = { content: [{ type: 'text', text: 'Cover story' }, ...photo.content] }

export const drafts = ['North', 'Other', 'South'].map((name) => ({
  id: name,
  renderKey: 'draft-' + name,
  name,
  role: 'assistant',
}))

export function draftGroups<M>(items: M[], reversed: boolean) {
  const messageIndexes = reversed ? [0, 2] : [2, 0]
  return [{ role: '', messages: [...messageIndexes.map((index) => items[index]), items[1]], messageIndexes }]
}

// Deliver the batch outside the click event, like a streaming response.
export function nextBatch() {
  return new Promise<string>((resolve) => requestAnimationFrame(() => resolve('Next update\n'.repeat(4))))
}

export const guarded = [
  { content: 'Private first' },
  { role: 'assistant', name: 'Early' },
  { role: 'user', content: 'Continue' },
  { role: 'assistant', name: 'Late' },
  { content: 'Private last' },
]

export const toolResults = [
  { role: 'assistant', content: 'Before lookup' },
  { role: 'tool', content: 'Private result' },
  { role: 'assistant', content: 'After lookup' },
]
