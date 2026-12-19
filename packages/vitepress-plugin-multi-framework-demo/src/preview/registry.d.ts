declare module '@multi-framework-demo/registry' {
  export const examples: import('../registry').DemoRegistry
}

declare module '@multi-framework-demo/vue-demos' {
  export const vueDemos: Readonly<Record<string, () => Promise<import('vue').Component>>>
}

declare module '@multi-framework-demo/setup' {
  export function setupPreview(): void
  export function wrapVue(
    component: import('vue').Component,
  ): import('vue').Component | Promise<import('vue').Component>
}
