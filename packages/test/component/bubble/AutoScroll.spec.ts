import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator } from '@playwright/test'
import { maxScrollDisplacement } from '../../playwright/scroll-position'
import AutoScrollLifecycle from './AutoScrollLifecycle.fixture.vue'
import AutoScrollFixture from './AutoScroll.fixture.vue'

const distanceToBottom = (scroller: Locator) =>
  scroller.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop)

const expectAtBottom = async (scroller: Locator) => {
  await expect.poll(() => distanceToBottom(scroller)).toBeLessThanOrEqual(1)
}

// Windows may disable scroll animations; these cases need an actual smooth scroll to interrupt.
test.use({ launchOptions: { args: ['--enable-smooth-scrolling'] } })

test.describe('useAutoScroll', () => {
  test('honors a manual command from an earlier mount hook while disabled', async ({ mount }) => {
    const host = await mount(AutoScrollLifecycle, { props: { manualOnMount: true } })
    const viewport = host.getByTestId('viewport')
    await expect(viewport).toHaveJSProperty('scrollHeight', 600)
    await expectAtBottom(viewport)
  })

  test('stops following when the effect scope ends while the host stays mounted', async ({ mount }) => {
    const host = await mount(AutoScrollLifecycle)
    const viewport = host.getByTestId('viewport')
    const content = host.getByTestId('transcript')
    await content.evaluate((el) => (el.style.height = '600px'))
    await expect(viewport).toHaveJSProperty('scrollTop', 440)
    await host.getByRole('button', { name: 'Stop scope' }).click()
    await content.evaluate((el) => (el.style.height = '900px'))
    await expect(viewport).toHaveJSProperty('scrollHeight', 900)
    expect(await maxScrollDisplacement(viewport, 440)).toBe(0)
  })

  test('preserves the first visible layout when scrollOnMount is false', async ({ mount }) => {
    const host = await mount(AutoScrollFixture, { props: { initiallyHidden: true } })
    const viewport = host.getByTestId('no-mount-scroll')
    await expect(viewport).toHaveJSProperty('scrollHeight', 520)
    expect(await maxScrollDisplacement(viewport, 0)).toBe(0)
  })

  test('reports actual scroll edges reactively even while following is paused', async ({ mount }) => {
    const host = await mount(AutoScrollFixture)
    const scroller = host.getByTestId('observed-scroll')
    const edges = async () => JSON.parse(await host.getByTestId('scroll-edges').innerText())
    await expect.poll(edges).toEqual({ top: false, bottom: true, left: true, right: true })
    await host.getByRole('button', { name: 'Pause auto scroll' }).click()
    await scroller.evaluate((element) => (element.scrollTop = 0))
    await expect.poll(edges).toEqual({ top: true, bottom: false, left: true, right: true })
  })

  test('refreshes bottom on resize alone while paused or disabled', async ({ mount }) => {
    const host = await mount(AutoScrollFixture)
    const scroller = host.getByTestId('observed-scroll')
    const bottom = async () => JSON.parse(await host.getByTestId('scroll-edges').innerText()).bottom
    await expect.poll(bottom).toBe(true)
    await host.getByRole('button', { name: 'Pause auto scroll' }).click()
    const top = await scroller.evaluate((el) => el.scrollTop)
    await host.getByRole('button', { name: 'Grow observed content' }).click()
    await expect.poll(bottom).toBe(false)
    await host.getByRole('button', { name: 'Toggle auto scroll' }).click()
    await scroller.evaluate((el) => (el.style.height = `${el.scrollHeight - el.scrollTop}px`))
    await expect.poll(bottom).toBe(true)
    await expect(scroller).toHaveJSProperty('scrollTop', top)
  })

  test('leaves later positioning alone after End at the bottom', async ({ mount, page }) => {
    const host = await mount(AutoScrollFixture)
    const scroller = host.getByTestId('observed-scroll')
    await expectAtBottom(scroller)
    await host.getByRole('button', { name: 'Pause auto scroll' }).click()
    await scroller.evaluate((el) => {
      el.tabIndex = 0
      el.focus()
    })
    await page.keyboard.press('End')
    await host.getByRole('button', { name: 'Grow observed content' }).click()
    await scroller.evaluate((el) => (el.scrollTop = 100))
    expect(await maxScrollDisplacement(scroller, 100)).toBe(0)
  })

  test('retains intermediate positions when restarting a smooth scroll', async ({ mount }) => {
    const host = await mount(AutoScrollFixture)
    const scroller = host.getByTestId('observed-scroll')
    await host.getByRole('button', { name: 'Toggle auto scroll' }).click()
    await host.getByRole('button', { name: 'Grow observed content' }).evaluate((button) => {
      for (let i = 0; i < 8; i++) (button as HTMLButtonElement).click()
    })
    const button = await host.getByRole('button', { name: 'Smooth scroll to bottom' }).elementHandle()
    const positions = await scroller.evaluate(async (el, trigger) => {
      const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const start = () => (trigger as HTMLButtonElement).click()
      el.scrollTop = 0
      await frame()
      start()
      for (let i = 0; i < 30 && el.scrollTop < 100; i++) await frame()
      const from = el.scrollTop
      const bottom = el.scrollHeight - el.clientHeight
      start()
      for (let i = 0; i < 30 && el.scrollTop === from; i++) await frame()
      return { from, next: el.scrollTop, bottom }
    }, button)
    expect(positions.from).toBeGreaterThan(0)
    expect(positions.next).toBeGreaterThan(positions.from)
    expect(positions.next).toBeLessThan(positions.bottom)
    await expectAtBottom(scroller)
  })

  test('follows repeated large content growth while at the bottom', async ({ mount }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('observed-scroll')

    await expectAtBottom(scroller)
    await component.getByRole('button', { name: 'Grow observed content' }).click()
    await expectAtBottom(scroller)
    await component.getByRole('button', { name: 'Grow observed content' }).click()
    await expectAtBottom(scroller)
  })

  test('preserves the reading position after the user scrolls upward', async ({ mount, page }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('observed-scroll')

    await expectAtBottom(scroller)
    await scroller.hover()
    await scroller.evaluate((element) => {
      element.scrollTop = element.scrollHeight
    })
    await page.mouse.wheel(0, -100)
    await expect.poll(() => distanceToBottom(scroller)).toBeGreaterThanOrEqual(100)
    const before = await scroller.evaluate((element) => element.scrollTop)

    await component.getByRole('button', { name: 'Grow observed content' }).click()
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBe(before)
  })

  test('stays away from the bottom when the user interrupts a smooth scroll', async ({ mount }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('observed-scroll')

    await expectAtBottom(scroller)
    await component.getByRole('button', { name: 'Grow observed content' }).click()
    await component.getByRole('button', { name: 'Grow observed content' }).click()
    await expectAtBottom(scroller)
    await component.getByRole('button', { name: 'Pause auto scroll' }).click()
    await scroller.evaluate((element) => {
      element.scrollTop = 0
      element.dispatchEvent(new Event('scroll'))
      return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    await scroller.evaluate((element) => {
      // Interrupt inside the browser so Playwright round trips cannot miss the animation.
      const interrupt = () => {
        const distance = element.scrollHeight - element.clientHeight - element.scrollTop
        if (element.scrollTop <= 0 || distance <= 20) return
        element.removeEventListener('scroll', interrupt)
        requestAnimationFrame(() => {
          element.setAttribute('data-interrupted-at', String(element.scrollTop))
          element.setAttribute(
            'data-interrupted-distance',
            String(element.scrollHeight - element.clientHeight - element.scrollTop),
          )
          element.scrollTop = 0
          element.dispatchEvent(new Event('scroll'))
        })
      }
      element.addEventListener('scroll', interrupt)
    })
    await component.getByRole('button', { name: 'Smooth scroll to bottom' }).click()
    await expect(scroller).toHaveAttribute('data-interrupted-at', /\d+/)
    expect(Number(await scroller.getAttribute('data-interrupted-at'))).toBeGreaterThan(0)
    expect(Number(await scroller.getAttribute('data-interrupted-distance'))).toBeGreaterThan(20)
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBe(0)
    await scroller.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)))

    await expect.poll(() => distanceToBottom(scroller)).toBeGreaterThan(20)
  })

  test('resumes preserved following intent when re-enabled', async ({ mount }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('observed-scroll')

    await expectAtBottom(scroller)
    await component.getByRole('button', { name: 'Toggle auto scroll' }).click()
    await component.getByRole('button', { name: 'Grow observed content' }).click()
    await expect.poll(() => distanceToBottom(scroller)).toBeGreaterThan(100)
    await component.getByRole('button', { name: 'Toggle auto scroll' }).click()
    await expectAtBottom(scroller)
  })

  test('does not resume following after pause when the scroll position is near the bottom', async ({ mount }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('observed-scroll')

    await expectAtBottom(scroller)
    await component.getByRole('button', { name: 'Pause auto scroll' }).click()
    await scroller.evaluate((element) => {
      element.scrollTop -= 10
      element.dispatchEvent(new Event('scroll'))
    })
    await expect.poll(() => distanceToBottom(scroller)).toBe(10)
    const scrollTopBeforeGrowth = await scroller.evaluate((element) => element.scrollTop)

    await component.getByRole('button', { name: 'Grow observed content' }).click()

    await expect(scroller).toHaveJSProperty('scrollHeight', 840)
    await scroller.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    await expect(scroller).toHaveJSProperty('scrollTop', scrollTopBeforeGrowth)
    await expect.poll(() => distanceToBottom(scroller)).toBeGreaterThan(100)
  })

  test('keeps following paused after a downward jump into the bottom threshold', async ({ mount }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('observed-scroll')

    await expectAtBottom(scroller)
    await component.getByRole('button', { name: 'Pause auto scroll' }).click()
    await scroller.evaluate((element) => {
      element.scrollTop = element.scrollHeight - element.clientHeight - 10
      element.dispatchEvent(new Event('scroll'))
    })
    await expect.poll(() => distanceToBottom(scroller)).toBe(10)
    const before = await scroller.evaluate((element) => element.scrollTop)

    await component.getByRole('button', { name: 'Grow observed content' }).click()
    await expect(scroller).toHaveJSProperty('scrollHeight', 840)
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBe(before)
  })

  test('keeps the deprecated source signature when the target ref also has a scrollRef property', async ({ mount }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('legacy-scroll')

    await expectAtBottom(scroller)
    await component.getByRole('button', { name: 'Grow legacy content' }).click()
    await expectAtBottom(scroller)
  })

  test('preserves an initial non-bottom position when scrollOnMount is false', async ({ mount }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('no-mount-scroll')
    const observedScroller = component.getByTestId('observed-scroll')

    await expect(scroller).toHaveJSProperty('scrollTop', 0)
    await component.getByRole('button', { name: 'Grow observed content' }).click()
    await expectAtBottom(observedScroller)
    await expect(scroller).toHaveJSProperty('scrollTop', 0)
  })

  test('follows content that mounts after the scroll root', async ({ mount }) => {
    const component = await mount(AutoScrollFixture)
    const scroller = component.getByTestId('delayed-scroll')

    await component.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    await component.getByRole('button', { name: 'Mount delayed content' }).click()
    await expect(component.getByTestId('delayed-content')).toHaveCSS('height', '520px')
    await expectAtBottom(scroller)
  })
})

test('releases pending and future resize scrolling when the host detaches following', async ({ mount, page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  const host = await mount(AutoScrollLifecycle)
  const viewport = host.getByTestId('viewport')
  const content = host.getByTestId('transcript')
  // Start without overflow so mount-time smooth scrolling cannot overlap the resize under test.
  await content.evaluate((el) => {
    el.style.height = '600px'
  })
  await expect(viewport).toHaveJSProperty('scrollHeight', 600)
  await expectAtBottom(viewport)
  const before = await viewport.evaluate((el) => el.scrollTop)
  expect(before).toBeGreaterThan(0)

  // Resize and detach in the same rendering cycle, before the queued follow frame runs.
  const atDetach = await content.evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() => {
          const observer = new ResizeObserver(() => {
            observer.disconnect()
            const top = el.parentElement!.scrollTop
            el.closest('section')!.querySelector('button')!.click()
            resolve(top)
          })
          observer.observe(el)
          el.style.height = '900px'
        })
      }),
  )
  expect(atDetach).toBe(before)
  await expect(host.getByRole('button', { name: 'Attach' })).toBeVisible()
  await expect(viewport).toHaveJSProperty('scrollTop', before)
  await content.evaluate(async (el) => {
    el.style.height = '1200px'
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  })
  await expect(viewport).toHaveJSProperty('scrollHeight', 1200)
  await expect(viewport).toHaveJSProperty('scrollTop', before)
  await host.getByRole('button', { name: 'Attach' }).click()
  await expectAtBottom(viewport)
  expect(errors).toEqual([])
})
