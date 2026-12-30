import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator, Page } from '@playwright/test'
import AutoScrollInput from './AutoScrollInput.fixture.vue'

const scrollTop = (scroller: Locator) => scroller.evaluate((element) => element.scrollTop)

const distanceToBottom = (scroller: Locator) =>
  scroller.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop)

const expectDistance = (scroller: Locator, distance: number) =>
  expect.poll(() => distanceToBottom(scroller)).toBeCloseTo(distance, 0)

/** Click without moving the mouse, then wait for ResizeObserver delivery and the scroll frame it schedules. */
const grow = async (component: Locator) => {
  const scroller = component.getByTestId('scroller')
  const height = await scroller.evaluate((element) => element.scrollHeight)
  await component.getByRole('button', { name: 'Grow content' }).dispatchEvent('click')
  await expect(scroller).toHaveJSProperty('scrollHeight', height + 100)
  await scroller.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve))
  })
}

const expectFollowing = async (component: Locator) => {
  await grow(component)
  await expectDistance(component.getByTestId('scroller'), 0)
}

const expectStopped = async (component: Locator) => {
  const scroller = component.getByTestId('scroller')
  const before = await scrollTop(scroller)
  await grow(component)
  expect(await scrollTop(scroller)).toBeCloseTo(before, 0)
  expect(await distanceToBottom(scroller)).toBeGreaterThanOrEqual(100)
}

/** Wait for browser scroll animations, which may outlast the input that started them. */
const waitForStable = (scroller: Locator) =>
  scroller.evaluate(async (element) => {
    let top = element.scrollTop
    for (let stableFrames = 0; stableFrames < 10; stableFrames++) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      if (element.scrollTop !== top) stableFrames = 0
      top = element.scrollTop
    }
  })

/** Move to an exact distance from the bottom; resuming depends on position, not on the input device. */
const scrollToDistance = async (scroller: Locator, distance: number) => {
  // Scrolling started on mount could otherwise overwrite the position.
  await waitForStable(scroller)
  await scroller.evaluate((element, value) => {
    element.scrollTop = element.scrollHeight - element.clientHeight - value
  }, distance)
  await waitForStable(scroller)
  await expectDistance(scroller, distance)
}

const swipe = async (page: Page, target: Locator, moves: [number, number][], fingers = 1) => {
  const box = (await target.boundingBox())!
  const session = await page.context().newCDPSession(page)
  const points = (dx: number, dy: number) =>
    Array.from({ length: fingers }, (_, id) => ({ id, x: box.x + 40 + id * 60 + dx, y: box.y + 10 + dy }))
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(0, 0) })
  for (const [dx, dy] of moves) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(dx, dy) })
  }
  // Lifting a moving finger starts a fling, which scrolls by a varying distance.
  await waitForStable(page.getByTestId('scroller'))
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test.use({
  hasTouch: true,
  launchOptions: { args: ['--enable-smooth-scrolling'], ignoreDefaultArgs: ['--hide-scrollbars'] },
})

test('slow upward wheel scrolling is never pulled back while content streams', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await component.getByTestId('message').hover()
  await component.getByRole('button', { name: 'Start streaming' }).dispatchEvent('click')
  // Sample every frame from the first wheel event; the final position alone would hide intermediate jumps.
  await scroller.evaluate((element) => {
    const sample = (previous: number) => {
      const current = element.scrollTop
      if (current > previous) element.setAttribute('data-pulled-back', 'true')
      requestAnimationFrame(() => sample(current))
    }
    element.addEventListener(
      'wheel',
      () => {
        element.setAttribute('data-start', String(element.scrollTop))
        sample(element.scrollTop)
      },
      { once: true },
    )
  })
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -2)
  await expect.poll(() => distanceToBottom(scroller)).toBeGreaterThan(100)
  const start = Number(await scroller.getAttribute('data-start'))
  expect(start - (await scrollTop(scroller))).toBeGreaterThan(20)
  await expect(scroller).not.toHaveAttribute('data-pulled-back')
})

test('a single small upward wheel stops following while content streams', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await component.getByTestId('message').hover()
  await component.getByRole('button', { name: 'Start streaming' }).dispatchEvent('click')
  await page.mouse.wheel(0, -3)
  await expect.poll(() => distanceToBottom(scroller)).toBeGreaterThan(150)
})

test('upward input stops following when it arrives before the scroll event of an automatic scroll', async ({
  mount,
}) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  await scroller.evaluate((element) => {
    const scrollTo = element.scrollTo.bind(element) as (options: ScrollToOptions) => void
    // The scroll event of this automatic scroll is dispatched in the next frame, after the input below.
    element.scrollTo = ((options: ScrollToOptions) => {
      scrollTo(options)
      element.scrollTo = scrollTo as typeof element.scrollTo
      queueMicrotask(() => {
        element.scrollTop -= 3
        element.dispatchEvent(new WheelEvent('wheel', { deltaY: -3, bubbles: true }))
      })
    }) as typeof element.scrollTo
  })
  await component.getByRole('button', { name: 'Grow content' }).dispatchEvent('click')
  await expectDistance(scroller, 3)
  await expectStopped(component)
})

for (const delta of [1, 5]) {
  test(`a ${delta}px upward scroll stops following until returning to the bottom when its scroll event precedes the wheel event`, async ({
    mount,
  }) => {
    const component = await mount(AutoScrollInput)
    const scroller = component.getByTestId('scroller')
    await expectDistance(scroller, 0)
    await waitForStable(scroller)
    // WebKit dispatches events in this order.
    await scroller.evaluate(async (element, value) => {
      element.scrollTop -= value
      await new Promise((resolve) => element.addEventListener('scroll', resolve, { once: true }))
      element.dispatchEvent(new WheelEvent('wheel', { deltaY: -value, bubbles: true }))
    }, delta)
    await waitForStable(scroller)
    await expectDistance(scroller, delta)
    await expectStopped(component)
    await scrollToDistance(scroller, 0)
    await expectFollowing(component)
  })
}

test('returning to the bottom before the content grows resumes following when the scroll event precedes the wheel event', async ({
  mount,
}) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  await scroller.evaluate(async (element) => {
    element.scrollTop -= 20
    await new Promise((resolve) => element.addEventListener('scroll', resolve, { once: true }))
    element.dispatchEvent(new WheelEvent('wheel', { deltaY: -20, bubbles: true }))
  })
  await scrollToDistance(scroller, 0)
  await expectFollowing(component)
})

test('an upward wheel that has already reached the top when it is dispatched stops following', async ({ mount }) => {
  // The whole scroll range is within the threshold, so only the wheel event itself can stop following.
  const component = await mount(AutoScrollInput, { props: { historyHeight: 60 } })
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  // WebKit updates the position before dispatching the wheel event.
  await scroller.evaluate((element) => {
    element.scrollTop = 0
    element.dispatchEvent(new WheelEvent('wheel', { deltaY: -40, bubbles: true }))
  })
  await waitForStable(scroller)
  await expectStopped(component)
})

for (const delta of [3, 40]) {
  test(`a single ${delta}px upward wheel stops following`, async ({ mount, page }) => {
    const component = await mount(AutoScrollInput)
    const scroller = component.getByTestId('scroller')
    await expectDistance(scroller, 0)
    await component.getByTestId('message').hover()
    await page.mouse.wheel(0, -delta)
    await expectDistance(scroller, delta)
    await expectStopped(component)
  })
}

test('a slight downward scroll after scrolling up does not resume following', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await component.getByTestId('message').hover()
  await page.mouse.wheel(0, -35)
  await expectDistance(scroller, 35)
  await page.mouse.wheel(0, 2)
  await expectDistance(scroller, 33)
  await expectStopped(component)
})

for (const { distance, resumes } of [
  { distance: 11, resumes: false },
  { distance: 10, resumes: true },
  { distance: 0, resumes: true },
]) {
  test(`scrolling down to ${distance}px from the bottom ${resumes ? 'resumes' : 'does not resume'} following`, async ({
    mount,
  }) => {
    const component = await mount(AutoScrollInput)
    const scroller = component.getByTestId('scroller')
    await expectDistance(scroller, 0)
    await scrollToDistance(scroller, 100)
    await scrollToDistance(scroller, distance)
    if (resumes) await expectFollowing(component)
    else await expectStopped(component)
  })
}

for (const distance of [5000, 45]) {
  test(`upward wheel interrupts a smooth scroll starting ${distance}px from the bottom`, async ({ mount }) => {
    const component = await mount(AutoScrollInput, { props: { historyHeight: 6000 } })
    const scroller = component.getByTestId('scroller')
    await expectDistance(scroller, 0)
    await scrollToDistance(scroller, distance)
    await scroller.hover()
    // Send the wheel event inside the browser so round trips cannot miss a short animation.
    await scroller.evaluate((element) => {
      element.addEventListener(
        'scroll',
        () => {
          element.dispatchEvent(new WheelEvent('wheel', { deltaY: -30, bubbles: true }))
          element.setAttribute('data-interrupted', 'true')
        },
        { once: true },
      )
    })
    await component.getByRole('button', { name: 'Smooth scroll to bottom' }).dispatchEvent('click')
    await expect(scroller).toHaveAttribute('data-interrupted', 'true')
    await waitForStable(scroller)
    expect(await distanceToBottom(scroller)).toBeGreaterThan(1)
    await expectStopped(component)
  })
}

test('Shift+Space on a button does not interrupt a smooth scroll to the bottom', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput, { props: { historyHeight: 6000 } })
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await scrollToDistance(scroller, 5000)
  await component.getByTestId('message').evaluate((element) => {
    const button = document.createElement('button')
    button.addEventListener('click', () => button.setAttribute('data-activated', 'true'))
    element.append(button)
    button.focus({ preventScroll: true })
  })
  await component.getByRole('button', { name: 'Smooth scroll to bottom' }).dispatchEvent('click')
  await expect.poll(() => distanceToBottom(scroller)).toBeLessThan(4900)
  await page.keyboard.press('Shift+Space')
  expect(await distanceToBottom(scroller)).toBeGreaterThan(1)
  await expect(component.getByTestId('message').locator('button')).toHaveAttribute('data-activated', 'true')
  await expectDistance(scroller, 0)
  await expectFollowing(component)
})

test('End after clicking a message resumes following while content streams', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await component.getByTestId('message').click()
  await component.getByRole('button', { name: 'Start streaming' }).dispatchEvent('click')
  await page.mouse.wheel(0, -25)
  await expect.poll(() => distanceToBottom(scroller)).toBeGreaterThan(50)
  await page.keyboard.press('End')
  // Following trails the streamed content by at most a few frames.
  await expect.poll(() => distanceToBottom(scroller)).toBeLessThan(20)
  const height = await scroller.evaluate((element) => element.scrollHeight)
  await expect.poll(() => scroller.evaluate((element) => element.scrollHeight)).toBeGreaterThan(height + 60)
  expect(await distanceToBottom(scroller)).toBeLessThan(20)
})

test('upward input cancels the return to the bottom started by End', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput, { props: { historyHeight: 6000 } })
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await scrollToDistance(scroller, 5000)
  await scroller.evaluate((element) => {
    element.tabIndex = 0
    element.focus()
  })
  await page.keyboard.press('End')
  await expect.poll(() => distanceToBottom(scroller)).toBeLessThan(4900)
  await page.keyboard.press('PageUp')
  await waitForStable(scroller)
  expect(await distanceToBottom(scroller)).toBeGreaterThan(100)
  await expectStopped(component)
})

test('upward scrolling inside a nested region keeps the outer container following', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const nested = component.getByTestId('nested')
  await expectDistance(component.getByTestId('scroller'), 0)
  await nested.evaluate((element) => (element.scrollTop = 200))
  await nested.hover()
  await page.mouse.wheel(0, -40)
  await expect(nested).toHaveJSProperty('scrollTop', 160)
  await expectFollowing(component)
})

test('upward scrolling past the top of a nested region stops following', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await component.getByTestId('nested').hover()
  await page.mouse.wheel(0, -20)
  await waitForStable(scroller)
  await expectDistance(scroller, 20)
  await expectStopped(component)
})

for (const overscroll of ['contain', 'none']) {
  for (const nestedHeight of [400, 40]) {
    test(`upward input follows the actual scroll of the outer container with overscroll ${overscroll} and ${nestedHeight}px nested content`, async ({
      mount,
      page,
    }) => {
      const component = await mount(AutoScrollInput, { props: { nestedHeight } })
      const scroller = component.getByTestId('scroller')
      const nested = component.getByTestId('nested')
      await expectDistance(scroller, 0)
      await waitForStable(scroller)
      await nested.evaluate((element, value) => (element.style.overscrollBehaviorY = value), overscroll)
      await scroller.evaluate((element) => {
        element.addEventListener('scroll', () => element.setAttribute('data-scrolled', 'true'))
      })
      await nested.hover()
      await page.mouse.wheel(0, -20)
      await waitForStable(scroller)
      // Whether the nested region isolates the scroll depends on the browser and platform.
      if ((await scroller.getAttribute('data-scrolled')) !== null) await expectStopped(component)
      else await expectFollowing(component)
    })
  }
}

for (const { name, target, init } of [
  { name: 'an isolated nested region', target: 'nested', init: {} },
  { name: 'Shift+wheel', target: 'message', init: { shiftKey: true } },
]) {
  test(`upward input from ${name} keeps following when the container does not scroll`, async ({ mount }) => {
    const component = await mount(AutoScrollInput)
    const scroller = component.getByTestId('scroller')
    await expectDistance(scroller, 0)
    await waitForStable(scroller)
    await component.getByTestId('nested').evaluate((element) => (element.style.overscrollBehaviorY = 'contain'))
    // Synthetic wheel events never scroll, regardless of how the platform chains scrolling.
    await component.getByTestId(target).evaluate((element, options) => {
      element.dispatchEvent(new WheelEvent('wheel', { deltaY: -20, bubbles: true, ...options }))
    }, init)
    await expectFollowing(component)
  })
}

test('an upward wheel stops following even when the browser drops its scroll', async ({ mount }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  // WebKit may discard the movement of a wheel step when automatic scrolling happens in the same frame.
  await component.getByTestId('message').evaluate((element) => {
    element.dispatchEvent(new WheelEvent('wheel', { deltaY: -20, bubbles: true }))
  })
  await waitForStable(scroller)
  await expectStopped(component)
})

test('upward input that does not scroll the previous container keeps the next one following', async ({ mount }) => {
  const component = await mount(AutoScrollInput)
  const next = component.getByTestId('other-scroller')
  await expectDistance(component.getByTestId('scroller'), 0)
  await expectDistance(next, 0)
  await waitForStable(next)
  // Swap in the next frame, before the unchanged position can be confirmed.
  await component.evaluate(async (element) => {
    const nested = element.querySelector<HTMLElement>('[data-testid="nested"]')!
    nested.style.overscrollBehaviorY = 'contain'
    nested.dispatchEvent(new WheelEvent('wheel', { deltaY: -20, bubbles: true }))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    Array.from(element.querySelectorAll('button'))
      .find((button) => button.textContent === 'Swap containers')!
      .click()
    // Moving the content out of the previous container lowers its position.
    element.querySelector('[data-testid="scroller"]')!.scrollTop = 0
  })
  await waitForStable(next)
  await grow(component)
  await expectDistance(next, 0)
})

const pressScrollbar = async (
  page: Page,
  scroller: Locator,
  side: 'left' | 'right' = 'right',
  button: 'left' | 'right' = 'left',
) => {
  const box = (await scroller.boundingBox())!
  // The thumb touches the lower end of the track while the container is at the bottom.
  const point = { x: side === 'left' ? box.x + 8 : box.x + box.width - 8, y: box.y + box.height - 20 }
  await page.mouse.move(point.x, point.y)
  await page.mouse.down({ button })
  return point
}

test('dragging the scrollbar up slightly stops following while content streams', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  await component.getByRole('button', { name: 'Start streaming' }).dispatchEvent('click')
  const { x, y } = await pressScrollbar(page, scroller)
  await page.mouse.move(x, y - 1)
  await page.mouse.move(x, y - 2)
  await page.mouse.up()
  await expect.poll(() => distanceToBottom(scroller)).toBeGreaterThan(150)
})

test('dragging the scrollbar up stops following even when content growth raises the position', async ({
  mount,
  page,
}) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  const before = await scrollTop(scroller)
  const { x, y } = await pressScrollbar(page, scroller)
  await grow(component)
  // Firefox raises scrollTop with the content height while the thumb is held.
  await scroller.evaluate((element, top) => (element.scrollTop = top), before + 50)
  await page.mouse.move(x, y - 1)
  await scroller.evaluate((element, top) => (element.scrollTop = top), before + 50)
  await page.mouse.up()
  await waitForStable(scroller)
  await expectStopped(component)
})

test('pressing the scrollbar without moving it resumes following on release', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  await pressScrollbar(page, scroller)
  await page.mouse.up()
  await expectFollowing(component)
})

test('right-clicking the scrollbar keeps following', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  // Chrome on macOS sends no pointerup once the context menu is open, so the button is never released here.
  await pressScrollbar(page, scroller, 'right', 'right')
  await expectFollowing(component)
})

// Ctrl+click opens the context menu on macOS only, so both outcomes are simulated.
for (const { action, end } of [
  { action: 'opening the context menu', end: 'contextmenu' },
  { action: 'dragging up slightly', end: 'pointerup' },
]) {
  test(`${action} with Ctrl on the scrollbar ${end === 'pointerup' ? 'stops' : 'keeps'} following`, async ({
    mount,
  }) => {
    const component = await mount(AutoScrollInput)
    const scroller = component.getByTestId('scroller')
    await expectDistance(scroller, 0)
    await waitForStable(scroller)
    await scroller.evaluate((element, type) => {
      const { right, bottom } = element.getBoundingClientRect()
      const init = { pointerId: 1, ctrlKey: true, bubbles: true, clientX: right - 8 }
      element.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientY: bottom - 20 }))
      if (type === 'pointerup') element.scrollTop -= 8
      element.dispatchEvent(new PointerEvent(type, { ...init, clientY: bottom - (type === 'pointerup' ? 22 : 20) }))
    }, end)
    await waitForStable(scroller)
    if (end === 'pointerup') {
      await expectDistance(scroller, 8)
      await expectStopped(component)
    } else await expectFollowing(component)
  })
}

test('dragging a scrollbar on the left side up slightly stops following', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await scroller.evaluate((element) => (element.style.direction = 'rtl'))
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  const { x, y } = await pressScrollbar(page, scroller, 'left')
  await page.mouse.move(x, y - 2)
  await page.mouse.up()
  await waitForStable(scroller)
  // The drag stays within bottomThreshold, so only recognizing the scrollbar can stop following.
  expect(await distanceToBottom(scroller)).toBeGreaterThan(0)
  expect(await distanceToBottom(scroller)).toBeLessThan(50)
  await expectStopped(component)
})

for (const { action, movement } of [
  { action: 'dragging the scrollbar up slightly', movement: 8 },
  { action: 'dragging the scrollbar to the top', movement: 205 },
  { action: 'pressing the scrollbar without moving it', movement: 0 },
]) {
  test(`${action} during a smooth scroll stops following`, async ({ mount, page }) => {
    const component = await mount(AutoScrollInput)
    const scroller = component.getByTestId('scroller')
    await expectDistance(scroller, 0)
    await scrollToDistance(scroller, 100)
    await scroller.evaluate((element) => {
      element.addEventListener(
        'pointerdown',
        () => {
          const distance = element.scrollHeight - element.clientHeight - element.scrollTop
          element.setAttribute('data-distance', String(distance))
        },
        { capture: true, once: true },
      )
    })
    const box = (await scroller.boundingBox())!
    const x = box.x + box.width - 8
    // The thumb is about 60px tall and moves 25px, so this point stays on it during the whole animation.
    const y = box.y + box.height - 43
    await page.mouse.move(x, y)
    await component.getByRole('button', { name: 'Smooth scroll to bottom' }).dispatchEvent('click')
    await scroller.evaluate(async (element) => {
      const start = element.scrollTop
      while (element.scrollTop <= start) await new Promise((resolve) => requestAnimationFrame(resolve))
    })
    await page.mouse.down()
    // The press must happen before the animation reaches the bottom.
    const pressed = Number(await scroller.getAttribute('data-distance'))
    expect(pressed).toBeGreaterThan(1)
    await waitForStable(scroller)
    // Chromium may drop the first move after the animation is interrupted.
    if (movement) await page.mouse.move(x, y - movement, { steps: movement })
    await waitForStable(scroller)
    const released = await scrollTop(scroller)
    if (movement === 205) expect(released).toBe(0)
    else if (movement) expect(await distanceToBottom(scroller)).toBeGreaterThan(pressed + movement)
    await page.mouse.up()
    await waitForStable(scroller)
    expect(await scrollTop(scroller)).toBeCloseTo(released, 0)
    await expectStopped(component)
  })
}

test('returning to the bottom within one throttle window resumes following', async ({ mount }) => {
  const component = await mount(AutoScrollInput, { props: { scrollThrottle: 500 } })
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  await scroller.evaluate(async (element) => {
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    element.dispatchEvent(new WheelEvent('wheel', { deltaY: -20, bubbles: true }))
    element.scrollTop -= 20
    await nextFrame()
    await nextFrame()
    element.scrollTop = element.scrollHeight
    await new Promise((resolve) => setTimeout(resolve, 600))
  })
  await expectFollowing(component)
})

test('swiping down stops following', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  await expectDistance(scroller, 0)
  // Chromium starts scrolling only after the finger has moved about 15px.
  await swipe(
    page,
    component.getByTestId('message'),
    [5, 10, 15, 20, 25, 30, 35].map((y) => [0, y]),
  )
  await waitForStable(scroller)
  expect(await distanceToBottom(scroller)).toBeGreaterThan(0)
  expect(await distanceToBottom(scroller)).toBeLessThan(50)
  await expectStopped(component)
})

test('horizontal swipes and multi-touch gestures keep following', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  await expectDistance(component.getByTestId('scroller'), 0)
  const message = component.getByTestId('message')
  await swipe(page, message, [
    [20, 1],
    [40, 2],
    [60, 4],
  ])
  await expectFollowing(component)
  await swipe(
    page,
    message,
    [
      [0, 10],
      [0, 20],
      [0, 30],
    ],
    2,
  )
  await expectFollowing(component)
})

for (const key of ['ArrowUp', 'PageUp', 'Home', 'Shift+Space']) {
  test(`${key} after clicking a message stops following in that container only`, async ({ mount, page }) => {
    // The whole scroll range is within the threshold, so only the key press itself can stop following.
    const component = await mount(AutoScrollInput, { props: { historyHeight: 60 } })
    const scroller = component.getByTestId('scroller')
    await expectDistance(scroller, 0)
    await expectDistance(component.getByTestId('other-scroller'), 0)
    await component.getByTestId('message').click()
    await page.keyboard.press(key)
    await expect(scroller).toHaveJSProperty('scrollTop', 0)
    await expectStopped(component)
    await expectDistance(component.getByTestId('other-scroller'), 0)
  })
}

test('ArrowUp stops following after the clicked node is replaced', async ({ mount, page }) => {
  const component = await mount(AutoScrollInput)
  const scroller = component.getByTestId('scroller')
  const message = component.getByTestId('message')
  await expectDistance(scroller, 0)
  await waitForStable(scroller)
  await message.evaluate((element) => (element.innerHTML = '<span>Streamed</span>'))
  await message.locator('span').click()
  await message.evaluate((element) => (element.innerHTML = '<span>Streamed again</span>'))
  await page.keyboard.press('ArrowUp')
  await waitForStable(scroller)
  // A single step stays within bottomThreshold, so only the key press itself can stop following.
  expect(await distanceToBottom(scroller)).toBeGreaterThan(0)
  expect(await distanceToBottom(scroller)).toBeLessThan(50)
  await expectStopped(component)
})
