import type { Locator } from '@playwright/test'

export async function dispatchCompositionEvent(
  editor: Locator,
  type: 'compositionstart' | 'compositionend',
  data: string,
) {
  await editor.evaluate(
    (element, { type, data }) => {
      element.dispatchEvent(new CompositionEvent(type, { bubbles: true, data }))
    },
    { type, data },
  )
}

export async function pressComposingKey(editor: Locator, key: string) {
  await editor.evaluate((element, key) => {
    const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, isComposing: true })
    Object.defineProperty(keydown, 'keyCode', { value: 229 })
    element.dispatchEvent(keydown)
  }, key)
}
