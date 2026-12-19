import type { Locator } from '@playwright/test'

export async function pressComposingKey(editor: Locator, key: string) {
  await editor.evaluate((element, key) => {
    const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, isComposing: true })
    Object.defineProperty(keydown, 'keyCode', { value: 229 })
    element.dispatchEvent(keydown)
  }, key)
}
