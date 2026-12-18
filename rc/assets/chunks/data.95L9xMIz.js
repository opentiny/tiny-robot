const a=`export const models = [
  { id: 'general-model', label: '通用模型' },
  { id: 'reasoning-model', label: '推理模型' },
] as const

export const sizes = [
  { label: 'small', value: 'small' as const },
  { label: 'normal', value: 'normal' as const },
  { label: 'large', value: 'large' as const },
] as const

export const variants = [
  { label: 'outline', value: 'outline' as const },
  { label: 'ghost', value: 'ghost' as const },
  { label: 'muted', value: 'muted' as const },
] as const
`;export{a as default};
