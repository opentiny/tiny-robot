export const frameworks = { vue: 'Vue', react: 'React', angular: 'Angular' } as const
export type Framework = keyof typeof frameworks

export function resolveFramework(value: string | null): Framework {
  return value && Object.hasOwn(frameworks, value) ? (value as Framework) : 'vue'
}
