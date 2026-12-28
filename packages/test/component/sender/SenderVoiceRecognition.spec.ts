import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator, Page } from '@playwright/test'
import ExportedSpeechHookFixture from './fixtures/ExportedSpeechHook.fixture.vue'
import SharedSpeechHookFixture from './fixtures/SharedSpeechHook.fixture.vue'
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
      if (!deferStart) this.begin()
    }

    begin() {
      this.onstart?.()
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

for (const secondOwner of ['idle', 'rejected'] as const) {
  test('preserves the shared session when the ' + secondOwner + ' owner unmounts', async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(SharedSpeechHookFixture)
    const first = component.getByTestId('owner-0')
    const second = component.getByTestId('owner-1')
    await first.getByTestId('start-voice').click()
    if (secondOwner === 'rejected') {
      await second.getByTestId('start-voice').click()
      await expect(second.getByTestId('voice-events')).toHaveText('["error:语音识别已在运行"]')
      await second.getByTestId('stop-voice').click()
    }
    await second.getByTestId('unmount').click()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(0)
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(0, ['尾段', true])
      recognition.onend?.()
    })
    await expect(first.getByTestId('voice-events')).toHaveText('["start","final:尾段","end"]')
    await first.getByTestId('start-voice').click()
    await expect(first.getByTestId('recording')).toHaveText('true')
  })
}

test('allows a rejected shared owner to start after the active session ends', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SharedSpeechHookFixture)
  const first = component.getByTestId('owner-0')
  const second = component.getByTestId('owner-1')
  await first.getByTestId('start-voice').click()
  await second.getByTestId('start-voice').click()
  await expect(second.getByTestId('voice-events')).toHaveText('["error:语音识别已在运行"]')
  await second.getByTestId('stop-voice').click()
  await first.getByTestId('unmount').click()
  expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(1)
  await page.evaluate(() => window.senderSpeechMock!.instances[0].onend?.())
  await second.getByTestId('start-voice').click()
  await expect(second.getByTestId('recording')).toHaveText('true')
  await page.evaluate(() => window.senderSpeechMock!.instances[1].onend?.())
  await expect(second.getByTestId('voice-events')).toHaveText('["error:语音识别已在运行","start","end"]')
})

for (const wrappedStart of [false, true]) {
  test('assigns concurrent asynchronous shared starts with wrapped start=' + wrappedStart, async ({ mount, page }) => {
    await installRecognition(page)
    await page.clock.install()
    const component = await mount(SharedSpeechHookFixture, {
      props: { concurrent: true, rebuilt: wrappedStart, wrappedStart },
    })
    await page.clock.pauseAt(Date.now() + 60_000)
    const first = component.getByTestId('owner-0')
    const second = component.getByTestId('owner-1')
    await first.getByTestId('start-voice').click()
    await second.getByTestId('start-voice').click()
    await component.getByTestId('release-second').click()
    await expect(second.getByTestId('voice-events')).toHaveText('["start"]')
    await component.getByTestId('release-first').click()
    await expect(first.getByTestId('voice-events')).toHaveText('["error:语音识别已在运行"]')
    await first.getByTestId('unmount').click()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(0)
    await second.getByTestId('start-voice').click()
    await page.clock.fastForward(300)
    await expect(second.getByTestId('voice-events')).toHaveText('["start"]')
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(0, [' 尾段 ', true])
      recognition.onend?.()
    })
    const tailEvents = wrappedStart ? '["start","final: 尾段 ","end"]' : '["start","final:尾段","end"]'
    await expect(second.getByTestId('voice-events')).toHaveText(tailEvents)
    await component.getByTestId('release-third').click()
    await expect(second.getByTestId('voice-events')).toHaveText(
      wrappedStart ? '["start","final: 尾段 ","end","start"]' : '["start","final:尾段","end","start"]',
    )
  })
}

test('preserves synchronous stop and restart for a WebSpeechHandler subclass', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(ExportedSpeechHookFixture, { props: { recognition: 'subclass' } })
  await expect(component.getByTestId('subclass-active')).toHaveText('false')
  await component.getByTestId('start-voice').click()
  await expect(component.getByTestId('subclass-active')).toHaveText('true')
  await component.getByTestId('stop-voice').click()
  await expect(component.getByTestId('subclass-active')).toHaveText('false')
  await expect(component.getByTestId('recording')).toHaveText('false')
  await expect(component.getByTestId('voice-events')).toHaveText('["start","cleanup","end"]')
  await component.getByTestId('start-voice').click()
  await component.getByTestId('start-voice').click()
  await expect(component.getByTestId('voice-events')).toHaveText(
    '["start","cleanup","end","start","cleanup","end","start"]',
  )
})

for (const restart of [true, false]) {
  test('honors a stop during deferred native start with restart=' + restart, async ({ mount, page }) => {
    await installRecognition(page)
    await page.clock.install()
    const component = await mount(SharedSpeechHookFixture, { props: { concurrent: true } })
    await page.clock.pauseAt(Date.now() + 60_000)
    const owner = component.getByTestId('owner-0')
    const events = owner.getByTestId('voice-events')
    await owner.getByTestId('start-voice').click()
    await owner.getByTestId('stop-voice').click()
    await owner.getByTestId('start-voice').click()
    if (!restart) await owner.getByTestId('stop-voice').click()
    await page.clock.fastForward(300)
    await expect(events).toHaveText('[]', { timeout: 1_000 })
    await component.getByTestId('release-first').click()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances.map(({ stops }) => stops))).toEqual([1])
    await expect(events).toHaveText('[]')
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(0, [' 尾段 ', true])
      recognition.onend?.()
    })
    await expect(events).toHaveText('["final:尾段","end"]')
    await component.getByTestId('release-second').click()
    await expect(events).toHaveText(restart ? '["final:尾段","end","start"]' : '["final:尾段","end"]')
    expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(restart ? 2 : 1)
  })
}

test('stops only the deferred session owned by an unmounted hook', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SharedSpeechHookFixture, { props: { concurrent: true } })
  const first = component.getByTestId('owner-0')
  const second = component.getByTestId('owner-1')
  await first.getByTestId('start-voice').click()
  await second.getByTestId('start-voice').click()
  await component.getByTestId('release-second').click()
  await expect(second.getByTestId('voice-events')).toHaveText('["start"]')
  await first.getByTestId('stop-voice').click()
  await first.getByTestId('unmount').click()
  expect(await page.evaluate(() => window.senderSpeechMock!.instances.map(({ stops }) => stops))).toEqual([0])
  await page.evaluate(() => window.senderSpeechMock!.instances[0].onend?.())
  await component.getByTestId('release-first').click()
  expect(await page.evaluate(() => window.senderSpeechMock!.instances.map(({ stops }) => stops))).toEqual([0, 1])
})

for (const wrappedStart of [false, true]) {
  for (const action of ['stop', 'unmount'] as const) {
    test(
      'stops an async rebuilt native session with wrapped start=' + wrappedStart + ' on ' + action,
      async ({ mount, page }) => {
        await installRecognition(page)
        const component = await mount(SharedSpeechHookFixture, {
          props: { concurrent: true, rebuilt: true, wrappedStart },
        })
        const owner = component.getByTestId('owner-0')
        const events = owner.getByTestId('voice-events')
        await owner.getByTestId('start-voice').click()
        await component.getByTestId('release-first').click()
        await expect(events).toHaveText('["start"]')
        if (action === 'stop') await owner.getByTestId('stop-voice').click()
        else await owner.getByTestId('unmount').click()
        expect(await page.evaluate(() => window.senderSpeechMock!.instances.map(({ stops }) => stops))).toEqual([1])
        if (action === 'stop') await expect(events).toHaveText('["start"]')
        await page.evaluate(() => {
          const recognition = window.senderSpeechMock!.instances[0]
          recognition.result(0, [' 尾段 ', true])
          recognition.onend?.()
        })
        if (action === 'stop') await expect(events).toHaveText('["start","final: 尾段 ","end"]')
      },
    )
  }
}

for (const action of ['stop', 'unmount'] as const) {
  test('stops a rebuilt session before native start on ' + action, async ({ mount, page }) => {
    await installRecognition(page, { deferStart: true })
    const component = await mount(SharedSpeechHookFixture, {
      props: { concurrent: true, rebuilt: true, wrappedStart: true },
    })
    const owner = component.getByTestId('owner-0')
    const events = owner.getByTestId('voice-events')
    await owner.getByTestId('start-voice').click()
    await component.getByTestId('release-first').click()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(1)
    if (action === 'stop') await owner.getByTestId('stop-voice').click()
    else await owner.getByTestId('unmount').click()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(1)
    if (action === 'stop') await expect(events).toHaveText('[]')
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.begin()
      recognition.result(0, ['尾段', true])
      recognition.onend?.()
    })
    if (action === 'stop') await expect(events).toHaveText('["final:尾段","end"]')
  })
}

test('keeps the shared session isolated before native start', async ({ mount, page }) => {
  await installRecognition(page, { deferStart: true })
  const component = await mount(SharedSpeechHookFixture, {
    props: { concurrent: true, rebuilt: true, wrappedStart: true },
  })
  const first = component.getByTestId('owner-0')
  const second = component.getByTestId('owner-1')
  await first.getByTestId('start-voice').click()
  await second.getByTestId('start-voice').click()
  await component.getByTestId('release-second').click()
  await component.getByTestId('release-first').click()
  await expect(first.getByTestId('voice-events')).toHaveText('["error:语音识别已在运行"]')
  await first.getByTestId('unmount').click()
  expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(0)
  await second.getByTestId('stop-voice').click()
  expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(1)
  await page.evaluate(() => window.senderSpeechMock!.instances[0].onend?.())
  await expect(second.getByTestId('voice-events')).toHaveText('["end"]')
})

for (const recognition of ['delegating', 'wrapped', 'rebuilt', 'stored', 'async-wrapped'] as const) {
  test('waits for a ' + recognition + ' subclass native session to end before restarting', async ({ mount, page }) => {
    await installRecognition(page)
    await page.clock.install()
    const component = await mount(ExportedSpeechHookFixture, { props: { recognition } })
    await page.clock.pauseAt(Date.now() + 60_000)
    const events = component.getByTestId('voice-events')
    await component.getByTestId('start-voice').click()
    if (recognition !== 'async-wrapped') await expect(component.getByTestId('delegating-active')).toHaveText('true')
    await expect(events).toHaveText('["start"]')
    await component.getByTestId('stop-voice').click()
    await component.getByTestId('start-voice').click()
    await page.clock.fastForward(300)
    await expect(events).toHaveText('["start"]')
    expect(
      await page.evaluate(() => window.senderSpeechMock!.instances.map((recognition) => recognition.stops)),
    ).toEqual([1])
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(0, [' 尾段 ', true])
      recognition.onend?.()
    })
    await expect(events).toHaveText(
      JSON.stringify([
        'start',
        recognition === 'wrapped' || recognition === 'async-wrapped' ? 'final:尾段' : 'final: 尾段 ',
        'end',
        'start',
      ]),
    )
    expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(2)
  })
}

for (const action of ['stop', 'unmount'] as const) {
  test('stops an asynchronously rebuilt session before native onstart on ' + action, async ({ mount, page }) => {
    await installRecognition(page, { deferStart: true })
    const component = await mount(ExportedSpeechHookFixture, { props: { recognition: 'async-all-wrapped' } })
    const events = component.getByTestId('voice-events')
    await component.getByTestId('start-voice').click()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(1)
    if (action === 'stop') await component.getByTestId('stop-voice').click()
    else await component.unmount()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances.map(({ stops }) => stops))).toEqual([1])
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(0, ['尾段', true])
      recognition.onend?.()
    })
    if (action === 'stop') await expect(events).toHaveText('["final:尾段","end"]')
  })
}

test('stops an asynchronously rebuilt session when every callback is wrapped while recording', async ({
  mount,
  page,
}) => {
  await installRecognition(page)
  const component = await mount(ExportedSpeechHookFixture, { props: { recognition: 'async-all-wrapped' } })
  const events = component.getByTestId('voice-events')
  await component.getByTestId('start-voice').click()
  await expect(events).toHaveText('["start"]')
  await component.getByTestId('stop-voice').click()
  expect(await page.evaluate(() => window.senderSpeechMock!.instances.map(({ stops }) => stops))).toEqual([1])
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['尾段', true])
    recognition.onend?.()
  })
  await expect(events).toHaveText('["start","final:尾段","end"]')
})

test('external disposal ends the owned session and cancels a queued restart', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(ExportedSpeechHookFixture, { props: { recognition: 'custom' } })
  const events = component.getByTestId('voice-events')
  await component.getByTestId('start-voice').click()
  await component.getByTestId('stop-voice').click()
  await component.getByTestId('start-voice').click()
  await component.getByTestId('dispose-voice').click()
  await expect(component.getByTestId('recording')).toHaveText('false')
  await page.evaluate(() => window.senderSpeechMock!.instances[0].onend?.())
  await expect(events).toHaveText('["start"]')
  await component.getByTestId('start-voice').click()
  await expect(events).toHaveText('["start","start"]')
  expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(2)
})

test('keeps concurrent asynchronously wrapped starts associated with their requesting hook', async ({
  mount,
  page,
}) => {
  await installRecognition(page)
  const component = await mount(SharedSpeechHookFixture, {
    props: { concurrent: true, wrappedCallbacks: true },
  })
  const first = component.getByTestId('owner-0')
  const second = component.getByTestId('owner-1')
  await first.getByTestId('start-voice').click()
  await second.getByTestId('start-voice').click()
  await component.getByTestId('release-second').click()
  await expect(second.getByTestId('voice-events')).toHaveText('["start"]')
  await component.getByTestId('release-first').click()
  await expect(first.getByTestId('voice-events')).toHaveText('["error:语音识别已在运行"]')
  await first.getByTestId('unmount').click()
  expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(0)
  await second.getByTestId('stop-voice').click()
  expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(1)
  await page.evaluate(() => window.senderSpeechMock!.instances[0].onend?.())
  await expect(second.getByTestId('voice-events')).toHaveText('["start","end"]')
})

test('starts a queued restart after the wrapped onEnd cleanup returns', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(ExportedSpeechHookFixture, { props: { recognition: 'wrapped-end' } })
  const events = component.getByTestId('voice-events')
  await component.getByTestId('start-voice').click()
  await component.getByTestId('stop-voice').click()
  await component.getByTestId('start-voice').click()
  await page.evaluate(() => window.senderSpeechMock!.instances[0].onend?.())
  await expect(events).toHaveText('["start","end","start"]')
  expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(2)
})

test('completes inherited stop synchronously when the subclass starts no native session', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(ExportedSpeechHookFixture, { props: { recognition: 'custom-start' } })
  await component.getByTestId('start-voice').click()
  await component.getByTestId('stop-voice').click()
  await expect(component.getByTestId('voice-events')).toHaveText('["start","end"]')
  expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(0)
})

test('preserves the overridden stop contract when the subclass starts native recognition', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(ExportedSpeechHookFixture, { props: { recognition: 'custom-stop' } })
  await component.getByTestId('start-voice').click()
  await expect(component.getByTestId('delegating-active')).toHaveText('true')
  await component.getByTestId('stop-voice').click()
  await expect(component.getByTestId('delegating-active')).toHaveText('false')
  await expect(component.getByTestId('voice-events')).toHaveText('["start","end"]')
  expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(1)
})

test('calls the supplied subclass stop contract on unmount', async ({ mount, page }) => {
  await installRecognition(page)
  let cleanups = 0
  const component = await mount(ExportedSpeechHookFixture, {
    props: { recognition: 'subclass' },
    on: { cleanup: () => cleanups++ },
  })
  await component.getByTestId('start-voice').click()
  await component.unmount()
  expect(cleanups).toBe(1)
})

test('keeps the exported speech hook compatible with a single argument', async ({ mount, page }) => {
  await mount(ExportedSpeechHookFixture)
  await page.getByRole('button', { name: '启动次数 0', exact: true }).click()
  await expect(page.getByRole('button', { name: '启动次数 1', exact: true })).toBeVisible()
})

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

for (const recognition of ['default', 'custom'] as const) {
  test('waits for native end before restarting with ' + recognition + ' WebSpeechHandler', async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(ExportedSpeechHookFixture, { props: { recognition } })
    const events = component.getByTestId('voice-events')
    await component.getByTestId('start-voice').click()
    await component.getByTestId('stop-voice').click()
    await component.getByTestId('start-voice').click()
    await expect(events).toHaveText('["start"]')
    const stops = await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(0, ['尾段', true])
      const end = recognition.onend
      end?.()
      end?.()
      return recognition.stops
    })
    expect(stops).toBe(1)
    await expect(events).toHaveText('["start","final:尾段","end","start"]')
    await expect(component.getByTestId('recording')).toHaveText('true')
    expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(2)
    await page.evaluate(() => window.senderSpeechMock!.instances[1].onend?.())
    await expect(events).toHaveText('["start","final:尾段","end","start","end"]')
    await expect(component.getByTestId('recording')).toHaveText('false')
  })
}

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

test('review: separates Latin words across native sessions', async ({ mount, page }) => {
  await installRecognition(page, { html: 'en' })
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: {} } })
  for (const [index, transcript] of ['hello', 'world', ' again'].entries()) {
    await voiceButton(component).click()
    await page.evaluate(
      ({ index, transcript }) => {
        const recognition = window.senderSpeechMock!.instances[index]
        recognition.result(0, [transcript, true])
        recognition.onend?.()
      },
      { index, transcript },
    )
  }
  expect(await component.getByTestId('model-value').textContent()).toBe('hello world again')
})

test('review: preserves browser spacing within one continuous native session', async ({ mount, page }) => {
  await installRecognition(page, { html: 'en' })
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  await voiceButton(component).click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['first', true])
    recognition.result(1, ['first', true], [' second', true])
    recognition.result(2, ['first', true], [' second', true], ['.', true])
  })
  expect(await component.getByTestId('model-value').textContent()).toBe('first second.')
})

for (const stopOnSpeechEnd of [true, false]) {
  test('review: native restart after speech-end with cancellation=' + stopOnSpeechEnd, async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config, stopOnSpeechEnd } })
    await voiceButton(component).click()
    await component.getByTestId('start-voice').click()
    expect(await page.evaluate(() => window.senderSpeechMock!.instances[0].stops)).toBe(1)
    await page.evaluate(() => window.senderSpeechMock!.instances[0].onend?.())
    await expect(component.getByTestId('voice-events')).toHaveText(
      stopOnSpeechEnd ? '["start","end"]' : '["start","end","start"]',
    )
    expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(stopOnSpeechEnd ? 1 : 2)
  })
}

test('review: a final delivered during stop cannot overwrite a successor draft', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, {
    props: { nativeSpeechConfig: config, autoReplace: true, initialValue: '旧草稿' },
  })
  await voiceButton(component).click()
  await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['已确认', true]))
  await expect(component.getByTestId('model-value')).toHaveText('已确认')
  await voiceButton(component).click()
  await component.getByTestId('switch-draft').click()
  const editor = component.locator('[contenteditable=true]')
  await expect(editor).toHaveText('新草稿')
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(1, ['已确认', true], ['迟到片段', true])
    recognition.onend?.()
  })
  await expect(component.getByTestId('model-value')).toHaveText('新草稿')
  await expect(editor).toHaveText('新草稿')
  await expect(component.getByTestId('voice-events')).toHaveText('["start","final:已确认","final:迟到片段","end"]')
})

test('review: keeps replacement mode for a final delivered after stopping during startup', async ({ mount, page }) => {
  await installRecognition(page, { deferStart: true })
  const component = await mount(SenderActionsFixture, {
    props: { nativeSpeechConfig: config, autoReplace: true, initialValue: '旧草稿' },
  })
  await voiceButton(component).click()
  await component.getByTestId('toggle-auto-replace').click()
  await component.getByTestId('stop-voice').click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.onstart?.()
    recognition.result(0, ['尾段', true])
    recognition.onend?.()
  })
  await expect(component.getByTestId('model-value')).toHaveText('尾段')
  await expect(component.getByTestId('voice-events')).toHaveText('["final:尾段","end"]')
})

for (const stopOnSpeechEnd of [false, true]) {
  test(
    'queues a native restart before the first onstart with cancellation on end=' + stopOnSpeechEnd,
    async ({ mount, page }) => {
      await installRecognition(page, { deferStart: true })
      const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config, stopOnSpeechEnd } })
      await component.getByTestId('start-voice').click()
      await component.getByTestId('stop-voice').click()
      await component.getByTestId('start-voice').click()
      const oldSessionStops = await page.evaluate(() => {
        const recognition = window.senderSpeechMock!.instances[0]
        recognition.result(0, ['尾段', true])
        recognition.onend?.()
        return recognition.stops
      })
      expect(oldSessionStops).toBe(1)
      const events = component.getByTestId('voice-events')
      await expect(events).toHaveText('["final:尾段","end"]')
      expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(stopOnSpeechEnd ? 1 : 2)
      if (!stopOnSpeechEnd) {
        await page.evaluate(() => window.senderSpeechMock!.instances[1].begin())
        await expect(events).toHaveText('["final:尾段","end","start"]')
      }
    },
  )
}

test('stop cancels a native restart queued before the first onstart', async ({ mount, page }) => {
  await installRecognition(page, { deferStart: true })
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  await component.getByTestId('start-voice').click()
  await component.getByTestId('stop-voice').click()
  await component.getByTestId('start-voice').click()
  await component.getByTestId('stop-voice').click()
  await page.evaluate(() => window.senderSpeechMock!.instances[0].onend?.())
  await expect(component.getByTestId('voice-events')).toHaveText('["end"]')
  expect(await page.evaluate(() => window.senderSpeechMock!.instances.length)).toBe(1)
})

test('review: a custom error rejects old results before and after a new start', async ({ mount }) => {
  const component = await mount(SenderActionsFixture, { props: { autoReplace: true, initialValue: '旧草稿' } })
  const events = component.getByTestId('voice-events')
  const model = component.getByTestId('model-value')
  await voiceButton(component).click()
  await component.getByTestId('emit-voice-final').click()
  await component.getByTestId('error-voice').click()
  await component.getByTestId('emit-stale-voice').click()
  await expect(model).toHaveText('语音结果')
  await expect(events).toHaveText('["start","final:语音结果","error:network"]')
  await voiceButton(component).click()
  await component.getByTestId('emit-stale-voice').click()
  await component.getByTestId('emit-voice-final').click()
  await expect(model).toHaveText('语音结果')
  await expect(events).toHaveText('["start","final:语音结果","error:network","start","final:语音结果"]')
})

test('review: async custom stop receives the last chunk before one end and isolates the next session', async ({
  mount,
}) => {
  const component = await mount(SenderActionsFixture, { props: { autoReplace: true, asyncSpeechStop: true } })
  const events = component.getByTestId('voice-events')
  const model = component.getByTestId('model-value')
  await voiceButton(component).click()
  await component.getByTestId('emit-voice-final').click()
  await voiceButton(component).click()
  await expect(events).toHaveText('["start","final:语音结果"]')
  await component.getByTestId('finish-voice-stop').click()
  await expect(model).toHaveText('语音结果最后一句')
  await expect(events).toHaveText('["start","final:语音结果","final:最后一句","end"]')
  await voiceButton(component).click()
  await component.getByTestId('emit-stale-voice').click()
  await component.getByTestId('emit-voice-final').click()
  await expect(model).toHaveText('语音结果')
  await expect(events).toHaveText('["start","final:语音结果","final:最后一句","end","start","final:语音结果"]')
})

test('review-2: synchronous input edits survive subsequent replacement finals', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, {
    props: { nativeSpeechConfig: config, autoReplace: true, switchDraftOnInput: true },
  })
  await voiceButton(component).click()
  await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['第一句', true]))
  await expect(component.locator('[contenteditable=true]')).toHaveText('新草稿')
  await page.evaluate(() => window.senderSpeechMock!.instances[0].result(1, ['第一句', true], ['第二句', true]))
  await expect(component.locator('[contenteditable=true]')).toHaveText('新草稿')
  await expect(component.getByTestId('model-value')).toHaveText('新草稿')
  await expect(component.getByTestId('voice-events')).toHaveText('["start","final:第一句","final:第二句"]')
})

for (const autoReplace of [false, true]) {
  for (const templateContent of [false, true]) {
    test(`preserves an appended replacement draft with autoReplace=${autoReplace}, template=${templateContent}`, async ({
      mount,
      page,
    }) => {
      await installRecognition(page)
      const component = await mount(SenderActionsFixture, {
        props: {
          nativeSpeechConfig: config,
          autoReplace,
          templateContent,
          initialValue: templateContent ? '<p><span data-template>模板</span></p><p>旧草稿</p>' : '旧草稿',
          replaceDraftInAppendTransaction: true,
        },
      })
      await voiceButton(component).click()
      await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['第一句', true]))
      await expect(component.locator('[contenteditable=true]')).toHaveText('新的独立草稿')
      await page.evaluate(() => window.senderSpeechMock!.instances[0].result(1, ['第一句', true], ['第二句', true]))
      await expect(component.locator('[contenteditable=true]')).toHaveText('新的独立草稿')
      await expect(component.getByTestId('model-value')).toHaveText('新的独立草稿')
      await expect(component.getByTestId('voice-events')).toHaveText('["start","final:第一句","final:第二句"]')
    })
  }
}

for (const mode of ['plain', 'template', 'new draft'] as const) {
  test(
    'keeps continuous speech insertion aligned after the first final in ' + mode + ' mode',
    async ({ mount, page }) => {
      await installRecognition(page)
      const templateContent = mode !== 'plain'
      const component = await mount(SenderActionsFixture, {
        props: {
          nativeSpeechConfig: config,
          templateContent,
          initialValue: templateContent
            ? '<p><span data-template>保留模板</span></p><p>\u200b<span data-template>待替换</span>旧文</p>'
            : '<p>保留文字</p><p>待替换</p>',
          switchDraftOnInput: mode === 'new draft',
        },
      })
      const editor = component.locator('.ProseMirror')
      const target = editor.locator('p').last()
      if (templateContent) await expect(editor.locator('.template-block')).toHaveCount(2)
      await editor.press('Control+End')
      await editor.press('Shift+Home')
      await voiceButton(component).click()
      await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['第一句', true]))
      await expect(target).toHaveText(mode === 'new draft' ? '新草稿' : '第一句')
      if (mode === 'template') {
        expect(
          await editor
            .locator('p')
            .first()
            .evaluate((element) => element.firstChild?.textContent),
        ).toBe('\u200b')
        await expect(editor.locator('.template-block')).toHaveCount(1)
      }
      await page.evaluate(() => window.senderSpeechMock!.instances[0].result(1, ['第一句', true], ['第二句', true]))
      await expect(component.getByTestId('voice-events')).toHaveText('["start","final:第一句","final:第二句"]')
      await expect(target).toHaveText(mode === 'new draft' ? '新草稿' : '第一句第二句')
    },
  )
}

test('review-2: stopped append results cannot modify a successor draft', async ({ mount, page }) => {
  await installRecognition(page)
  const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config } })
  await voiceButton(component).click()
  await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['第一句', true]))
  await voiceButton(component).click()
  await component.getByTestId('switch-draft').click()
  await expect(component.locator('[contenteditable=true]')).toHaveText('新草稿')
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(1, ['第一句', true], ['最后一句', true])
    recognition.onend?.()
  })
  await expect(component.getByTestId('model-value')).toHaveText('新草稿')
  await expect(component.getByTestId('voice-events')).toHaveText('["start","final:第一句","final:最后一句","end"]')
})

for (const initialValue of ['world', ' world', '世界']) {
  test(`review-2: preserves the right word boundary before ${initialValue}`, async ({ mount, page }) => {
    await installRecognition(page, { html: 'en' })
    const component = await mount(SenderActionsFixture, { props: { nativeSpeechConfig: config, initialValue } })
    const editor = component.locator('[contenteditable=true]')
    await editor.press('Home')
    await voiceButton(component).click()
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(0, ['hello', true])
      recognition.result(1, ['hello', true], [' again', true])
      recognition.onend?.()
    })
    await expect(editor).toHaveText('hello again' + (initialValue === 'world' ? ' ' : '') + initialValue)
  })
}

for (const legacySpeechStop of ['void', 'promise'] as const) {
  for (const autoInsert of [false, true]) {
    test(`review-2: legacy ${legacySpeechStop} stop preserves tail with autoInsert=${autoInsert}`, async ({
      mount,
    }) => {
      const component = await mount(SenderActionsFixture, { props: { legacySpeechStop, autoReplace: true } })
      if (!autoInsert) await component.getByTestId('toggle-auto-insert').click()
      await voiceButton(component).click()
      await component.getByTestId('emit-voice-final').click()
      await voiceButton(component).click()
      await expect(component.getByTestId('voice-events')).toHaveText('["start","final:语音结果","end"]')
      await component.getByTestId('finish-voice-stop').click()
      await expect(component.getByTestId('voice-events')).toHaveText(
        '["start","final:语音结果","end","final:最后一句"]',
      )
      await expect(component.getByTestId('model-value')).toHaveText(autoInsert ? '语音结果最后一句' : '')
      await voiceButton(component).click()
      await component.getByTestId('emit-stale-voice').click()
      await expect(component.getByTestId('voice-events')).toHaveText(
        '["start","final:语音结果","end","final:最后一句","start"]',
      )
    })
  }

  test('review-3: queued restart keeps the ' + legacySpeechStop + ' stop tail', async ({ mount, page }) => {
    await page.clock.install()
    const component = await mount(SenderActionsFixture, { props: { legacySpeechStop, autoReplace: true } })
    await page.clock.pauseAt(Date.now() + 60_000)
    await component.getByTestId('start-voice').click()
    await component.getByTestId('start-voice').click()
    await component.getByTestId('finish-voice-stop').click()
    await expect(component.getByTestId('voice-events')).toHaveText('["start","end","final:最后一句"]')
    await page.clock.fastForward(200)
    await expect(component.getByTestId('voice-events')).toHaveText('["start","end","final:最后一句","start"]')
  })
}

test('review-3: custom startup restart is queued until the first stop ends', async ({ mount }) => {
  const component = await mount(SenderActionsFixture, { props: { asyncSpeechStop: true, deferSpeechStart: true } })
  await component.getByTestId('start-voice').click()
  await component.getByTestId('stop-voice').click()
  await component.getByTestId('start-voice').click()
  await component.getByTestId('finish-voice-stop').click()
  await expect(component.getByTestId('voice-events')).toHaveText('["final:最后一句","end"]')
})

test('review-2: a second custom stop abandons a stalled completion and permits restart', async ({ mount }) => {
  const component = await mount(SenderActionsFixture, { props: { asyncSpeechStop: true, autoReplace: true } })
  await voiceButton(component).click()
  await voiceButton(component).click()
  await voiceButton(component).click()
  await expect(component.getByTestId('voice-events')).toHaveText('["start","end"]')
  await voiceButton(component).click()
  await component.getByTestId('finish-voice-stop').click()
  await component.getByTestId('emit-voice-final').click()
  await expect(component.getByTestId('model-value')).toHaveText('语音结果')
  await expect(component.getByTestId('voice-events')).toHaveText('["start","end","start","final:语音结果"]')
})

test('review-4: repeated start during restart grace keeps one successor', async ({ mount, page }) => {
  await page.clock.install()
  const component = await mount(SenderActionsFixture, { props: { legacySpeechStop: 'void' } })
  await page.clock.pauseAt(Date.now() + 60_000)
  await component.getByTestId('start-voice').click()
  await component.getByTestId('start-voice').click()
  await component.getByTestId('start-voice').click()
  await page.clock.fastForward(200)
  await expect(component.getByTestId('voice-events')).toHaveText('["start","end","start"]')
  await component.getByTestId('stop-voice').click()
  await expect(component.getByTestId('voice-events')).toHaveText('["start","end","start","end"]')
})

test('review-4: rejected insertion restores the previous range', async ({ mount, page }) => {
  await installRecognition(page, { html: 'en' })
  const component = await mount(SenderActionsFixture, {
    props: { nativeSpeechConfig: config, initialValue: 'worldwide', rejectFirstVoiceTransaction: true },
  })
  await component.locator('[contenteditable=true]').press('Home')
  await voiceButton(component).click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['hello', true])
    recognition.result(1, ['hello', true], [' again', true])
  })
  await expect(component.locator('[contenteditable=true]')).toHaveText('hello again worldwide')
  await expect(component.getByTestId('voice-events')).toHaveText('["start","final:hello","final: again"]')
})

for (const action of ['cancel', 'timeout', 'unmount'] as const) {
  test(`review-2: Aliyun pending request supports ${action}`, async ({ mount, page }) => {
    await page.clock.install()
    await page.route('**/api/aliyun/asr?*', () => undefined)
    const component = await mount(SenderActionsFixture, { props: { aliyunSpeech: true } })
    await page.evaluate(() => {
      const recorder = (Object as unknown as { 'Recorder-Core-Export': { prototype: Record<string, unknown> } })[
        'Recorder-Core-Export'
      ]
      recorder.prototype.open = (success: () => void) => success()
      recorder.prototype.start = () => undefined
      recorder.prototype.close = () => undefined
      recorder.prototype.stop = (success: (blob: Blob) => void) => success(new Blob(['audio']))
    })
    await voiceButton(component).click()
    const request = page.waitForRequest('**/api/aliyun/asr?*')
    await voiceButton(component).click()
    await request
    const failed = page.waitForEvent('requestfailed', (request) => request.url().includes('/api/aliyun/asr'))
    if (action === 'cancel') await voiceButton(component).click()
    else if (action === 'unmount') await component.getByTestId('toggle-voice-mounted').click()
    else await page.clock.fastForward(30000)
    await failed
    const events = component.getByTestId('voice-events')
    if (action === 'cancel') await expect(events).toHaveText('["start","end"]')
    else if (action === 'unmount') await expect(events).toHaveText('["start"]')
    else await expect(events).toContainText('error:')
    await expect(component.getByTestId('model-value')).toHaveText('')
    if (action !== 'unmount') {
      await voiceButton(component).click()
      await expect(events).toContainText(',"start"]')
    }
  })
}

test.describe('autoReplace', () => {
  for (const autoReplace of [undefined, false, true]) {
    test(`writes final chunks with mode ${String(autoReplace)} and updates v-model`, async ({ mount, page }) => {
      await installRecognition(page)
      const component = await mount(SenderActionsFixture, {
        props: { nativeSpeechConfig: config, autoReplace, initialValue: '已有内容' },
      })
      const editor = component.locator('[contenteditable=true]')
      await editor.press('End')
      await voiceButton(component).click()
      await expect(editor).toHaveText('已有内容')
      await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['临时', false]))
      await expect(editor).toHaveText('已有内容')
      await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['你好', true]))
      const prefix = autoReplace ? '' : '已有内容'
      await expect(editor).toHaveText(prefix + '你好')
      await page.evaluate(() => window.senderSpeechMock!.instances[0].result(1, ['你好', true], ['，世界', true]))
      await expect(editor).toHaveText(prefix + '你好，世界')
      await expect(component.getByTestId('model-value')).toHaveText(prefix + '你好，世界')
      await expect(component.getByTestId('voice-events')).toHaveText(
        JSON.stringify(['start', 'interim:临时', 'final:你好', 'interim:你好', 'final:，世界']),
      )
    })
  }

  test('replaces template nodes and treats recognition text as plain text', async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(SenderActionsFixture, {
      props: { nativeSpeechConfig: config, autoReplace: true, templateContent: true },
    })
    const editor = component.locator('[contenteditable=true]').first()
    await expect(editor).toContainText('模板内容')
    await voiceButton(component).click()
    await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['<b>语音</b> & 文本', true]))
    await expect(editor).toHaveText('<b>语音</b> & 文本')
    await expect(editor.locator('b')).toHaveCount(0)
    await expect(component.getByTestId('model-value')).toHaveText('<b>语音</b> & 文本')
    await expect(editor.locator('[contenteditable=false]')).toHaveCount(0)
  })

  test('retains identical final chunks and ignores revised or withdrawn interim text', async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(SenderActionsFixture, {
      props: { nativeSpeechConfig: config, autoReplace: true, initialValue: '旧内容' },
    })
    await voiceButton(component).click()
    await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['好', true], ['世', false]))
    await expect(component.getByTestId('model-value')).toHaveText('好')
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(1, ['好', true], ['世界', false])
      recognition.result(1, ['好', true])
      recognition.result(1, ['好', true], ['好', true])
      recognition.result(0, ['好', true], ['好', true])
    })
    await expect(component.getByTestId('model-value')).toHaveText('好好')
    await expect(component.getByTestId('voice-events')).toHaveText(
      JSON.stringify(['start', 'final:好', 'interim:好世', 'interim:好世界', 'interim:好', 'final:好']),
    )
  })

  test('replaces existing mention nodes with the confirmed transcript', async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(SenderActionsFixture, {
      props: {
        nativeSpeechConfig: config,
        autoReplace: true,
        mentionContent: true,
        initialValue:
          '<p>旧文字<span data-mention data-id="existing" data-label="原有提及" data-value="old">@原有提及</span></p>',
      },
    })
    const editor = component.locator('[contenteditable=true]')
    await expect(editor).toContainText('原有提及')
    await voiceButton(component).click()
    await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['新的语音', true]))
    await expect(editor).toHaveText('新的语音')
    await expect(editor.locator('[contenteditable=false]')).toHaveCount(0)
    await expect(component.getByTestId('model-value')).toHaveText('新的语音')
  })

  test('unmount preserves confirmed input and discards late replacement results', async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(SenderActionsFixture, {
      props: { nativeSpeechConfig: config, autoReplace: true, initialValue: '旧内容' },
    })
    await voiceButton(component).click()
    await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['已确认', true]))
    await component.getByTestId('toggle-voice-mounted').click()
    const stops = await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(1, ['已确认', true], ['过期', true])
      recognition.onend?.()
      return recognition.stops
    })
    expect(stops).toBe(1)
    await expect(component.getByTestId('model-value')).toHaveText('已确认')
    await expect(component.getByTestId('voice-events')).toHaveText('["start","final:已确认"]')
  })

  test('receives the last final after stop and resets accumulated text for a new session', async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(SenderActionsFixture, {
      props: { nativeSpeechConfig: config, autoReplace: true, initialValue: '旧内容' },
    })
    const button = voiceButton(component)
    await button.click()
    await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['第一句', true]))
    await button.click()
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(1, ['第一句', true], ['最后一句', true])
      const end = recognition.onend
      end?.()
      end?.()
    })
    await expect(component.getByTestId('model-value')).toHaveText('第一句最后一句')
    await expect(component.getByTestId('voice-events')).toHaveText('["start","final:第一句","final:最后一句","end"]')
    await button.click()
    await expect(component.getByTestId('model-value')).toHaveText('第一句最后一句')
    await page.evaluate(() => window.senderSpeechMock!.instances[1].result(0, ['新一轮', true]))
    await expect(component.getByTestId('model-value')).toHaveText('新一轮')
  })

  for (const hasFinal of [false, true]) {
    test(`preserves confirmed input on error with hasFinal=${hasFinal} and resets on restart`, async ({
      mount,
      page,
    }) => {
      await installRecognition(page)
      const component = await mount(SenderActionsFixture, {
        props: { nativeSpeechConfig: config, autoReplace: true, initialValue: '旧内容' },
      })
      await voiceButton(component).click()
      await page.evaluate((hasFinal) => {
        const recognition = window.senderSpeechMock!.instances[0]
        if (hasFinal) recognition.result(0, ['已确认', true])
        else recognition.result(0, ['临时', false])
        recognition.onerror?.({ error: 'network' })
        recognition.result(0, ['过期', true])
      }, hasFinal)
      await expect(component.getByTestId('model-value')).toHaveText(hasFinal ? '已确认' : '旧内容')
      await voiceButton(component).click()
      await page.evaluate(() => window.senderSpeechMock!.instances[1].result(0, ['重新开始', true]))
      await expect(component.getByTestId('model-value')).toHaveText('重新开始')
    })
  }

  test('keeps existing input when a session ends with only empty finals and interim', async ({ mount, page }) => {
    await installRecognition(page)
    const component = await mount(SenderActionsFixture, {
      props: { nativeSpeechConfig: config, autoReplace: true, initialValue: '旧内容' },
    })
    await voiceButton(component).click()
    await page.evaluate(() => {
      const recognition = window.senderSpeechMock!.instances[0]
      recognition.result(0, ['', true], ['临时', false])
      recognition.result(1, ['', true])
      recognition.onend?.()
    })
    await expect(component.getByTestId('model-value')).toHaveText('旧内容')
  })

  for (const autoReplace of [false, true]) {
    test(`autoInsert=false delivers events without changing input in mode ${autoReplace}`, async ({ mount, page }) => {
      await installRecognition(page)
      const component = await mount(SenderActionsFixture, {
        props: { nativeSpeechConfig: config, autoReplace, initialValue: '旧内容' },
      })
      await component.getByTestId('toggle-auto-insert').click()
      await voiceButton(component).click()
      await page.evaluate(() => window.senderSpeechMock!.instances[0].result(0, ['语音', true]))
      await expect(component.getByTestId('model-value')).toHaveText('旧内容')
      await expect(component.getByTestId('voice-events')).toHaveText('["start","final:语音"]')
    })
  }

  for (const initialMode of [false, true]) {
    test(`mode ${initialMode} stays fixed until the next session`, async ({ mount, page }) => {
      await installRecognition(page)
      const component = await mount(SenderActionsFixture, {
        props: { nativeSpeechConfig: config, autoReplace: initialMode, initialValue: '旧内容' },
      })
      await component.locator('[contenteditable=true]').press('End')
      await voiceButton(component).click()
      await component.getByTestId('toggle-auto-replace').click()
      await page.evaluate(() => {
        const recognition = window.senderSpeechMock!.instances[0]
        recognition.result(0, ['第一', true])
        recognition.result(1, ['第一', true], ['第二', true])
        recognition.onend?.()
      })
      const first = initialMode ? '第一第二' : '旧内容第一第二'
      await expect(component.getByTestId('model-value')).toHaveText(first)
      await voiceButton(component).click()
      await page.evaluate(() => window.senderSpeechMock!.instances[1].result(0, ['新一轮', true]))
      await expect(component.getByTestId('model-value')).toHaveText(initialMode ? first + '新一轮' : '新一轮')
    })
  }

  test('custom handlers deliver final chunks and empty finals keep existing content', async ({ mount }) => {
    const component = await mount(SenderActionsFixture, { props: { autoReplace: true, initialValue: '旧内容' } })
    await voiceButton(component).click()
    await component.getByTestId('emit-voice-empty-final').click()
    await expect(component.getByTestId('model-value')).toHaveText('旧内容')
    await component.getByTestId('emit-voice-final').click()
    await expect(component.getByTestId('model-value')).toHaveText('语音结果')
    await component.getByTestId('emit-voice-final').click()
    await expect(component.getByTestId('model-value')).toHaveText('语音结果语音结果')
    await voiceButton(component).click()
    await voiceButton(component).click()
    await component.getByTestId('emit-voice-final').click()
    await expect(component.getByTestId('model-value')).toHaveText('语音结果')
  })
})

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

test('continuous recognition demo replaces final chunks, receives stop results and reports errors', async ({
  mount,
  page,
}) => {
  await installRecognition(page)
  const component = await mount(VoiceContinuousDemo)
  const button = component.getByRole('button').first()
  await expect(component.getByRole('status')).toHaveCount(0)
  await expect(component.locator('dl, details')).toHaveCount(0)
  await component.getByRole('checkbox', { name: '整框替换', exact: false }).check()
  await expect(component.locator('[contenteditable=true]')).toHaveText('识别前已有的输入内容')
  await button.click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['你好', true], ['今天', false])
    recognition.result(1, ['你好', true], ['，世界', true], ['正在', false])
  })
  await expect(component.locator('[contenteditable=true]')).toHaveText('你好，世界')
  await page.evaluate(() => {
    window.senderSpeechMock!.instances[0].result(2, ['你好', true], ['，世界', true])
  })
  await expect(component.locator('[contenteditable=true]')).toHaveText('你好，世界')
  await button.click()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(2, ['你好', true], ['，世界', true], ['。', true])
    recognition.onend?.()
  })
  await expect(component.locator('[contenteditable=true]')).toHaveText('你好，世界。')
  await button.click()
  await expect(component.locator('[contenteditable=true]')).toHaveText('你好，世界。')
  await page.evaluate(() => window.senderSpeechMock!.instances[1].onerror?.({ error: 'network' }))
  await expect(component.getByRole('alert')).toHaveText('识别失败 network')
  await button.click()
  await expect(component.getByRole('alert')).toHaveCount(0)
})

test('continuous recognition demo explains unavailable browser support', async ({ mount, page }) => {
  await installRecognition(page, { supported: false })
  const component = await mount(VoiceContinuousDemo)
  await expect(component.getByText('当前浏览器未提供 Web Speech 语音识别。')).toBeVisible()
  await expect(component.getByText('点击麦克风开始，再次点击停止。')).toHaveCount(0)
})

test('continuous recognition demo appends by default and applies replacement on the next session', async ({
  mount,
  page,
}) => {
  await installRecognition(page)
  const component = await mount(VoiceContinuousDemo)
  const button = component.getByRole('button').first()
  await component.locator('[contenteditable=true]').press('End')
  await button.click()
  await component.getByRole('checkbox', { name: '整框替换', exact: false }).check()
  await page.evaluate(() => {
    const recognition = window.senderSpeechMock!.instances[0]
    recognition.result(0, ['第一轮', true])
    recognition.onend?.()
  })
  await expect(component.locator('[contenteditable=true]')).toHaveText('识别前已有的输入内容第一轮')
  await button.click()
  await page.evaluate(() => window.senderSpeechMock!.instances[1].result(0, ['第二轮', true]))
  await expect(component.locator('[contenteditable=true]')).toHaveText('第二轮')
})
