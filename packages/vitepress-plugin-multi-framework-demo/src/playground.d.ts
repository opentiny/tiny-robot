declare module 'virtual:multi-framework-demo-playground' {
  const playground: {
    path: string
    examples?: readonly string[]
    projectLinks?: Readonly<Record<string, Partial<Record<import('./frameworks.js').Framework, string>>>>
  } | null
  export default playground
}
