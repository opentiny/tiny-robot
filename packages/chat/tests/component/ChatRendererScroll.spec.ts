import { expect, test } from '../../../test/component-test'
import ChatRendererScroll from './ChatRendererScroll.fixture.vue'
import {
  atBottom,
  distance,
  resize,
  settle,
  settleRendererRecovery,
} from '../../../test/component/chat/scrollAssertions'

test.use({ launchOptions: { args: ['--enable-smooth-scrolling'] } })

test('End in an independently scrollable message region does not move the chat container', async ({ mount }) => {
  const component = await mount(ChatRendererScroll)
  const root = component.getByTestId('first-root')
  const inner = component.locator('[data-testid="inner-scroll"]').last()
  await atBottom(root)
  await inner.focus()
  await root.evaluate((el) => {
    el.style.scrollBehavior = 'auto'
    el.scrollTop -= 200
  })
  await settle(root)
  const before = await root.evaluate((el) => el.scrollTop)
  await inner.press('End')
  await expect(inner).toHaveJSProperty('scrollTop', 160)
  await expect(root).toHaveJSProperty('scrollTop', before)
})

test('End consumed by a message control preserves its selection behavior and renderer pause', async ({ mount }) => {
  const component = await mount(ChatRendererScroll)
  const root = component.getByTestId('first-root')
  const probe = component.locator('.context-probe').last()
  const listbox = probe.getByRole('listbox')
  await atBottom(root)
  await listbox.focus()
  await resize(probe)
  await settle(root)
  const before = await root.evaluate((el) => el.scrollTop)
  await expect(listbox.getByRole('option', { name: 'Option A' })).toHaveAttribute('aria-selected', 'true')
  await listbox.press('End')
  await expect(listbox.getByRole('option', { name: 'Option B' })).toHaveAttribute('aria-selected', 'true')
  await expect(root).toHaveJSProperty('scrollTop', before)
  await root.evaluate((el) => {
    el.scrollTop -= 100
    // 等待滚动停止后的修正，避免只验证事件分发当帧而漏掉延迟回底。
    return new Promise((resolve) => setTimeout(resolve, 500))
  })
  await expect(root).toHaveJSProperty('scrollTop', before - 100)
  await component.getByTestId('grow').click()
  await settle(root)
  await expect(root).toHaveJSProperty('scrollTop', before - 100)
})

test('End in the sender input does not clear a renderer pause', async ({ mount }) => {
  const component = await mount(ChatRendererScroll)
  const root = component.getByTestId('first-root')
  await atBottom(root)
  await component.locator('.context-probe').last().getByTestId('expand').click()
  await settle(root)
  const before = await root.evaluate((el) => el.scrollTop)
  const input = component.getByTestId('sender-input')
  await input.press('End')
  await settle(root)
  await expect(root).toHaveJSProperty('scrollTop', before)
  await root.evaluate((el) => {
    el.scrollTop -= 100
    return new Promise((resolve) => setTimeout(resolve, 500))
  })
  await expect(root).toHaveJSProperty('scrollTop', before - 100)
  await component.getByTestId('grow').click()
  await settle(root)
  await expect(root).toHaveJSProperty('scrollTop', before - 100)
})

for (const action of ['resume', 'up', 'leave-range', 'growth'] as const) {
  test(`downward scrolling during an animation rechecks recovery after ${action}`, async ({ mount }) => {
    const component = await mount(ChatRendererScroll)
    const root = component.getByTestId('first-root')
    const probe = component.locator('.context-probe')
    await atBottom(root)
    await probe.evaluate((el) => {
      el.animate([{ opacity: 0.99 }, { opacity: 1 }], 10_000)
    })
    await resize(probe)
    await settle(root)
    await root.evaluate((el) => {
      el.scrollTop = el.scrollHeight - el.clientHeight - 30
    })
    await settle(root)
    await expect.poll(() => distance(root)).toBe(30)
    if (action === 'up' || action === 'leave-range') {
      await root.evaluate(
        (el, offset) => {
          el.scrollTop -= offset
        },
        action === 'up' ? 10 : 40,
      )
    } else if (action === 'growth') {
      await component.getByTestId('grow').click()
    }
    await settle(root)
    const before = await root.evaluate((el) => el.scrollTop)
    await probe.evaluate((el) => {
      el.getAnimations().forEach((animation) => animation.finish())
    })
    await settle(root)
    if (action === 'resume') await atBottom(root)
    else await expect(root).toHaveJSProperty('scrollTop', before)
    await component.getByTestId('grow').click()
    await settle(root)
    if (action === 'resume') await atBottom(root)
    else await expect(root).toHaveJSProperty('scrollTop', before)
  })
}

test('a pending renderer recovery cannot clear a newer anchor pause', async ({ mount }) => {
  const component = await mount(ChatRendererScroll)
  const root = component.getByTestId('first-root')
  await atBottom(root)
  await component.evaluate((el) => {
    for (const id of ['expand', 'collapse', 'anchor']) {
      el.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click()
    }
  })
  await settle(root)
  const before = await root.evaluate((el) => el.scrollTop)
  await component.getByTestId('grow').click()
  await settle(root)
  await expect(root).toHaveJSProperty('scrollTop', before)
  await expect.poll(() => distance(root)).toBeGreaterThan(100)
})

for (const actualBottom of [true, false]) {
  test(`container growth ${actualBottom ? 'resumes at the actual bottom' : 'does not resume within 50px'}`, async ({
    mount,
  }) => {
    const component = await mount(ChatRendererScroll)
    const root = component.getByTestId('first-root')
    await atBottom(root)
    await resize(component.locator('.context-probe'))
    await settle(root)
    await root.evaluate((el, atBottom) => {
      el.style.height = `${el.clientHeight + 1200 - (atBottom ? 0 : 30)}px`
    }, actualBottom)
    await settle(root)
    if (actualBottom) await atBottom(root)
    else await expect.poll(() => distance(root)).toBe(30)
    const before = await root.evaluate((el) => el.scrollTop)
    await component.getByTestId('grow').click()
    await settle(root)
    if (actualBottom) await atBottom(root)
    else await expect(root).toHaveJSProperty('scrollTop', before)
  })
}

test('changing the scroll root invalidates pending recovery and rebinds it to the current container', async ({
  mount,
}) => {
  const component = await mount(ChatRendererScroll)
  const first = component.getByTestId('first-root')
  const second = component.getByTestId('second-root')
  await atBottom(first)
  await component.evaluate((el) => {
    el.querySelector<HTMLElement>('[data-testid="expand"]')!.click()
    el.querySelector<HTMLElement>('[data-testid="switch-root"]')!.click()
  })
  await atBottom(second)
  await second.evaluate((el) => {
    el.scrollTop -= 200
    el.dispatchEvent(new Event('scroll'))
  })
  await expect.poll(() => distance(second)).toBeGreaterThanOrEqual(200)
  await settle(second)
  await resize(component.locator('.context-probe'))
  await settle(second)
  await settleRendererRecovery(second)
  const before = await second.evaluate((el) => el.scrollTop)
  await first.evaluate((el) => {
    el.scrollTop = el.scrollHeight
    el.dispatchEvent(new Event('scroll'))
  })
  await component.getByTestId('grow').click()
  await settle(second)
  await expect(second).toHaveJSProperty('scrollTop', before)
  await second.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await settle(second)
  await component.getByTestId('grow').click()
  await atBottom(second)
})

test('changing the scroll root keeps following content growth during its first scroll', async ({ mount }) => {
  const component = await mount(ChatRendererScroll)
  const first = component.getByTestId('first-root')
  const second = component.getByTestId('second-root')
  const initialHeight = await second.evaluate((el) => el.scrollHeight)

  await atBottom(first)
  await resize(component.locator('.context-probe'))
  await settle(first)
  await second.evaluate((el) => {
    el.addEventListener('scroll', () => document.querySelector<HTMLElement>('[data-testid="grow"]')!.click(), {
      once: true,
    })
  })
  await component.getByTestId('switch-root').click()

  await expect.poll(() => second.evaluate((el) => el.scrollHeight)).toBeGreaterThan(initialHeight)
  await atBottom(second)
  await component.getByTestId('grow').click()
  await atBottom(second)
})

for (const position of ['bottom', 'history', 'anchor'] as const) {
  test(`changing the scroll root while disabled preserves recovery at ${position}`, async ({ mount }) => {
    const component = await mount(ChatRendererScroll)
    const first = component.getByTestId('first-root')
    const second = component.getByTestId('second-root')
    await atBottom(first)
    await resize(component.locator('.context-probe'))
    if (position === 'anchor') await component.getByTestId('anchor').click()
    await component.getByTestId('toggle-enabled').click()
    await component.getByTestId('switch-root').click()
    await settle(second)
    await settle(second)
    await expect(second).toHaveJSProperty('scrollTop', 0)
    if (position !== 'history') {
      await second.evaluate((el) => {
        el.scrollTop = el.scrollHeight
      })
      await settle(second)
    }
    const before = await second.evaluate((el) => el.scrollTop)
    await component.getByTestId('toggle-enabled').click()
    await settle(second)
    await component.getByTestId('grow').click()
    await settle(second)
    if (position === 'bottom') await atBottom(second)
    else {
      await expect(second).toHaveJSProperty('scrollTop', before)
      await expect.poll(() => distance(second)).toBeGreaterThan(100)
    }
    if (position === 'anchor') return
    if (position === 'history') {
      await second.evaluate((el) => {
        el.scrollTop = el.scrollHeight - el.clientHeight - 30
      })
      await atBottom(second)
    }
    await component.getByTestId('grow').click()
    await atBottom(second)
  })
}

test('changing the scroll root preserves persistent anchor pause', async ({ mount }) => {
  const component = await mount(ChatRendererScroll)
  const first = component.getByTestId('first-root')
  const second = component.getByTestId('second-root')
  await atBottom(first)
  await component.getByTestId('anchor').click()
  await component.getByTestId('switch-root').click()
  await resize(component.locator('.context-probe'))
  await second.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await settle(second)
  const before = await second.evaluate((el) => el.scrollTop)
  await component.getByTestId('grow').click()
  await settle(second)
  await expect(second).toHaveJSProperty('scrollTop', before)
  await expect.poll(() => distance(second)).toBeGreaterThan(100)
})

test('disabling auto scroll while recovery is pending keeps the reading position', async ({ mount }) => {
  const component = await mount(ChatRendererScroll)
  const root = component.getByTestId('first-root')
  await atBottom(root)
  await component.evaluate((el) => {
    for (const id of ['expand', 'collapse', 'toggle-enabled']) {
      el.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click()
    }
  })
  await settle(root)
  const before = await root.evaluate((el) => el.scrollTop)
  await component.getByTestId('grow').click()
  await settle(root)
  await expect(root).toHaveJSProperty('scrollTop', before)
})

test('unmounting cancels pending recovery and further movement of the old container', async ({ mount, page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  const component = await mount(ChatRendererScroll)
  const root = component.getByTestId('first-root')
  await atBottom(root)
  await component.evaluate((el) => {
    el.querySelector<HTMLElement>('[data-testid="expand"]')!.click()
    el.querySelector<HTMLElement>('[data-testid="detach"]')!.click()
    requestAnimationFrame(() => {
      const root = el.querySelector<HTMLElement>('[data-testid="first-root"]')!
      root.scrollTop = 100
      root.setAttribute('data-unmounted-at', String(root.scrollTop))
    })
  })
  await expect(component.locator('.context-probe')).toHaveCount(0)
  await settle(root)
  await expect(root).toHaveAttribute('data-unmounted-at', '100')
  await expect(root).toHaveJSProperty('scrollTop', 100)
  expect(errors).toEqual([])
})

test('Vue expansion transitions preserve the reading position until the user returns to the bottom', async ({
  mount,
}) => {
  const component = await mount(ChatRendererScroll)
  const root = component.getByTestId('first-root')
  const probe = component.locator('.context-probe')
  await atBottom(root)
  const before = await root.evaluate((el) => el.scrollTop)
  const height = await root.evaluate((el) => el.scrollHeight)
  await resize(probe, 'animated-toggle')
  await expect.poll(() => root.evaluate((el) => el.scrollHeight)).toBeGreaterThan(height + 400)
  await expect(root).toHaveJSProperty('scrollTop', before)
  await expect(probe.getByTestId('animated-content')).not.toHaveClass(/probe-expand-enter-active/)
  await component.getByTestId('grow').click()
  await settle(root)
  await expect(root).toHaveJSProperty('scrollTop', before)
  await root.evaluate((el) => {
    el.scrollTop = el.scrollHeight - el.clientHeight - 30
  })
  await atBottom(root)
  await component.getByTestId('grow').click()
  await atBottom(root)
})

for (const actualBottom of [true, false]) {
  test(`animated collapse ${actualBottom ? 'restores following at the actual bottom' : 'preserves a historical position'}`, async ({
    mount,
  }) => {
    const component = await mount(ChatRendererScroll)
    const root = component.getByTestId('first-root')
    const probe = component.locator('.context-probe')
    await atBottom(root)
    const before = await root.evaluate((el) => el.scrollTop)
    await resize(probe, 'animated-toggle')
    await expect(probe.getByTestId('animated-content')).toHaveCSS('height', '1400px')
    if (!actualBottom) {
      await root.evaluate((el, top) => {
        el.scrollTop = top - 30
      }, before)
    }
    await resize(probe, 'animated-toggle')
    await expect(probe.getByTestId('animated-content')).toHaveCount(0)
    await settle(root)
    await component.getByTestId('grow').click()
    await settle(root)
    if (actualBottom) await atBottom(root)
    else {
      await expect(root).toHaveJSProperty('scrollTop', before - 30)
      await expect.poll(() => distance(root)).toBeGreaterThan(100)
    }
  })
}

for (const position of ['bottom', 'history', 'anchor'] as const) {
  test(`re-enabling auto scroll rechecks renderer pause at ${position}`, async ({ mount }) => {
    const component = await mount(ChatRendererScroll)
    const root = component.getByTestId('first-root')
    await atBottom(root)
    await component.getByTestId('toggle-enabled').click()
    await resize(component.locator('.context-probe'))
    await settle(root)
    await root.evaluate((el, position) => {
      el.scrollTop = el.scrollHeight - el.clientHeight - (position === 'history' ? 30 : 0)
    }, position)
    await settle(root)
    if (position === 'anchor') await component.getByTestId('anchor').click()
    const before = await root.evaluate((el) => el.scrollTop)
    await component.getByTestId('toggle-enabled').click()
    await settle(root)
    await component.getByTestId('grow').click()
    await settle(root)
    if (position === 'bottom') await atBottom(root)
    else {
      await expect(root).toHaveJSProperty('scrollTop', before)
      await expect.poll(() => distance(root)).toBeGreaterThan(100)
    }
  })
}
