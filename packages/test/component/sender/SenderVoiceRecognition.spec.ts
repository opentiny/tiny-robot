import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator, Page } from '@playwright/test'
import SenderActionsFixture from './fixtures/SenderActions.fixture.vue'
import VoiceContinuousDemo from '../../../../docs/demos/sender/voice-continuous.vue'

function setupRecognition({
  html = 'zh-CN',
  supported = true,
  deferStart = false,
}: {
  html?: string | null
  supported?: boolean
  deferStart?: boolean
}) {
  const descriptors = [
    [window, 'SpeechRecognition'],
    [window, 'webkitSpeechRecognition'],
    [navigator, 'language'],
  ] as const
  const original = descriptors.map(([target, key]) => Object.getOwnPropertyDescriptor(target, key))
  const originalLang = document.documentElement.getAttribute('lang')

  class Recognition {
    lang = 'native'
    continuous = false
    interimResults = false
    stops = 0
    onstart: (() => void) | null = null
    onend: (() => void) | null = null
    onerror: ((event: { error: string }) => void) | null = null
    onresult: ((event: { resultIndex: number; results: unknown[] }) => void) | null = null

    constructor() {
      instances.push(this)
    }

    start() {
      if (!deferStart) this.onstart?.()
    }

    stop() {
      this.stops++
    }

    result(resultIndex: number, ...entries: [string, boolean][]) {
      const results = entries.map(([transcript, isFinal]) =>
        Object.assign([{ transcript, confidence: 1 }], {
          isFinal,
          item: (i: number) => (i === 0 ? { transcript, confidence: 1 } : null),
        }),
      )
      this.onresult?.({ resultIndex, results: Object.assign(results, { item: (i: number) => results[i] ?? null }) })
    }
  }

  const instances: Recognition[] = []
  Reflect.deleteProperty(window, 'webkitSpeechRecognition')
  Reflect.deleteProperty(window, 'SpeechRecognition')
  if (supported) Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: Recognition })
  Object.defineProperty(navigator, 'language', { configurable: true, value: 'en-US' })
  if (html === null) document.documentElement.removeAttribute('lang')
  else document.documentElement.lang = html

  return {
    instances,
    restore() {
      descriptors.forEach(([target, key], index) => {
        const descriptor = original[index]
        if (descriptor) Object.defineProperty(target, key, descriptor)
        else Reflect.deleteProperty(target, key)
      })
      if (originalLang === null) document.documentElement.removeAttribute('lang')
      else document.documentElement.lang = originalLang
    },
  }
}

declare global {
  interface Window {
    senderSpeechMock?: ReturnType<typeof setupRecognition>
  }
}

async function installRecognition(page: Page, options: Parameters<typeof setupRecognition>[0] = {}) {
  await page.evaluate(
    'window.senderSpeechMock = (' + setupRecognition.toString() + ')(' + JSON.stringify(options) + ')',
  )
}

test.afterEach(async ({ page }) => {
  await page.evaluate(() => window.senderSpeechMock?.restore())
})

const config = { continuous: true, interimResults: true }

function voiceButton(component: Locator) {
  return component.getByTestId('child-actions').getByRole('button').nth(4)
}

test('emits only new final chunks and publishes the full interim preview', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  await voiceButton(component).click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['你好', true], ['今天', false])
    recognition.result(1, ['你好', true], ['，世界', true], ['正在', false])
  })
  await expect(component.getByTestId('voice-events')).toHaveText(
    JSON.stringify(['start', 'final:你好', 'interim:你好今天', 'final:，世界', 'interim:你好，世界正在']),
  )
  await expect(component.locator('[contenteditable=true]')).toHaveText('你好，世界')
})

test('retains identical final text from distinct indices, including multiple finals in one event', async ({
  mount,
  page,
}) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  await voiceButton(component).click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['好', true], ['好', true])
    recognition.result(0, ['好', true], ['好', true])
  })
  await expect(component.getByTestId('voice-events')).toHaveText(JSON.stringify(['start', 'final:好', 'final:好']))
  await expect(component.locator('[contenteditable=true]')).toHaveText('好好')
})

test('updates and withdraws interim text, including an empty preview', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  await voiceButton(component).click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['世', false])
    recognition.result(0, ['世界', false])
    recognition.result(0)
    recognition.result(0, ['你好', true], ['临时', false])
    recognition.result(1, ['你好', true])
  })
  await expect(component.getByTestId('voice-events')).toHaveText(
    JSON.stringify([
      'start',
      'interim:世',
      'interim:世界',
      'interim:',
      'final:你好',
      'interim:你好临时',
      'interim:你好',
    ]),
  )
  await expect(component.locator('[contenteditable=true]')).toHaveText('你好')
})

test('retains the final result after stop and waits for one native end before becoming idle', async ({
  mount,
  page,
}) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  const button = voiceButton(component)
  await button.click()
  await button.click()
  await button.click()
  await expect(component.getByTestId('voice-events')).toHaveText('["start"]')
  const stops = await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['最后一句', true])
    const end = recognition.onend
    end?.()
    end?.()
    return recognition.stops
  })
  expect(stops).toBe(1)
  await expect(component.getByTestId('voice-events')).toHaveText('["start","final:最后一句","end"]')
  await expect(component.locator('[contenteditable=true]')).toHaveText('最后一句')
  await button.click()
  await expect(component.getByTestId('voice-events')).toHaveText('["start","final:最后一句","end","start"]')
})

test('starts the next session at index zero and ignores an old result listener', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  const button = voiceButton(component)
  await button.click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    const oldResult = recognition.onresult
    recognition.result(0, ['第一轮', true])
    recognition.onend?.()
    window.addEventListener('stale-speech-result', () => oldResult?.({ resultIndex: 0, results: [] }), { once: true })
  })
  await button.click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances.at(-1)!
    window.dispatchEvent(new Event('stale-speech-result'))
    recognition.result(0, ['第二轮', true], ['新预览', false])
  })
  await expect(component.getByTestId('voice-events')).toHaveText(
    JSON.stringify(['start', 'final:第一轮', 'end', 'start', 'final:第二轮', 'interim:第二轮新预览']),
  )
})

test('ignores events after an error and allows a fresh start', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  const button = voiceButton(component)
  await button.click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    const oldEnd = recognition.onend
    recognition.onerror?.({ error: 'network' })
    recognition.result(0, ['过期', true])
    recognition.onend?.()
    oldEnd?.()
    recognition.onerror?.({ error: 'aborted' })
  })
  await expect(component.getByTestId('voice-events')).toHaveText('["start","error:network"]')
  await expect(component.locator('[contenteditable=true]')).toHaveText('')
  await button.click()
  await expect(component.getByTestId('voice-events')).toHaveText('["start","error:network","start"]')
})

for (const stage of ['starting', 'recording', 'stopping']) {
  test(`unmount stops a ${stage} session once and discards late events`, async ({ mount, page }) => {
    await installRecognition(page, { deferStart: stage === 'starting' })
    const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
    const button = voiceButton(component)
    await button.click()
    if (stage === 'stopping') await button.click()
    await component.getByTestId('toggle-voice-mounted').click()
    await expect(button).toHaveCount(0)
    const stops = await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.onstart?.()
      recognition.result(0, ['过期', true])
      recognition.onend?.()
      return recognition.stops
    })
    expect(stops).toBe(1)
    await expect(component.locator('[contenteditable=true]')).toHaveText('')
    await expect(component.getByTestId('voice-events')).toHaveText(stage === 'starting' ? '[]' : '["start"]')
  })
}

const languages = [
  { label: 'explicit', lang: ' fr-CA ', html: 'zh-CN', expected: 'fr-CA' },
  { label: 'html', html: ' zh-CN ', expected: 'zh-CN' },
  { label: 'missing html', html: null, expected: 'en-US' },
  { label: 'empty html', html: '', expected: 'en-US' },
  { label: 'blank html', html: '  ', expected: 'en-US' },
  { label: 'blank explicit', lang: '  ', html: 'zh-CN', expected: 'zh-CN' },
]

for (const { label, lang, html, expected } of languages) {
  test(`configures recognition language from ${label}`, async ({ mount, page }) => {
    await installRecognition(page, { html })
    const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: { ...config, lang } } })
    await voiceButton(component).click()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances[0])).toMatchObject({
      lang: expected,
      continuous: true,
      interimResults: true,
    })
  })
}

test('hides the native voice button when Web Speech is unavailable', async ({ mount, page }) => {
  await installRecognition(page, { supported: false })
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: {} } })
  await expect(voiceButton(component)).toHaveCount(0)
})

test('continuous recognition demo shows final chunks, withdrawn previews, language and stop ordering', async ({
  mount,
  page,
}) => {
  await installRecognition(page)
  const component = await mount(VoiceContinuousDemo)
  const button = component.getByRole('button').first()
  const details = component.locator('dd')
  await button.click()
  await expect(details.nth(0)).toHaveText('zh-CN')
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['你好', true], ['今天', false])
    recognition.result(1, ['你好', true], ['，世界', true], ['正在', false])
  })
  await expect(component.locator('[contenteditable=true]')).toHaveText('你好，世界')
  await expect(details.nth(1)).toHaveText('你好，世界')
  await expect(details.nth(2)).toHaveText('你好，世界正在')
  await page.evaluate(() => {
    window.senderSpeechMock!.instances[0].result(2, ['你好', true], ['，世界', true])
  })
  await expect(details.nth(2)).toHaveText('你好，世界')
  await button.click()
  await expect(component.getByRole('status')).toHaveText('识别中')
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(2, ['你好', true], ['，世界', true], ['。', true])
    recognition.onend?.()
  })
  await expect(component.locator('[contenteditable=true]')).toHaveText('你好，世界。')
  await expect(component.getByRole('status')).toHaveText('已结束')
  await expect(component.locator('li').last()).toHaveText('end')
  await button.click()
  await expect(details.nth(1)).toHaveText('暂无')
  await expect(component.locator('li')).toHaveText(['start'])
  await page.evaluate(() => window.senderSpeechMock!.instances[1].onerror?.({ error: 'network' }))
  await expect(component.getByRole('status')).toHaveText('识别失败 network')
})

test('continuous recognition demo explains unavailable browser support', async ({ mount, page }) => {
  await installRecognition(page, { supported: false })
  const component = await mount(VoiceContinuousDemo)
  await expect(component.getByText('当前浏览器未提供 Web Speech 语音识别。')).toBeVisible()
  await expect(component.getByText('点击麦克风连续说两句话', { exact: false })).toHaveCount(0)
})
