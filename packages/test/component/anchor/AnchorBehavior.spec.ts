import { expect, test } from '@playwright/experimental-ct-vue'
import {
  defaultAnchorActiveResolver,
  defaultAnchorSearchMatcher,
  ensureAnchorSegments,
} from '../../../components/src/anchor/defaults'
import type { AnchorItem } from '../../../components/src/anchor/index.type'
import { anchorItems as items } from './AnchorBehavior.data'
import AnchorBehaviorFixture from './AnchorBehavior.fixture.vue'

const buttonSelector = '.tr-anchor__item'
const manualProps = { expandTrigger: 'manual' as const, expanded: true, activeOffset: 0 }

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test.describe('Anchor pure defaults', () => {
  test('matches labels case-insensitively and returns exact highlight segments', () => {
    expect(defaultAnchorSearchMatcher(items[0], ' ALPHA ')).toEqual([
      { text: 'Alpha', highlighted: true },
      { text: ' release', highlighted: false },
    ])
    expect(defaultAnchorSearchMatcher(items[0], 'release')).toEqual([
      { text: 'Alpha ', highlighted: false },
      { text: 'release', highlighted: true },
    ])
  })

  test('uses searchText for matching without highlighting unrelated label text', () => {
    expect(defaultAnchorSearchMatcher(items[1], 'rollback')).toEqual([{ text: 'Beta testing', highlighted: false }])
    expect(defaultAnchorSearchMatcher(items[1], 'missing')).toBe(false)
  })

  test('returns the unmodified label for an empty query and supplies fallback segments', () => {
    expect(defaultAnchorSearchMatcher(items[0], '   ')).toEqual([{ text: 'Alpha release', highlighted: false }])
    expect(ensureAnchorSegments(items[0], false)).toEqual([{ text: 'Alpha release', highlighted: false }])
    expect(ensureAnchorSegments(items[0], [])).toEqual([{ text: 'Alpha release', highlighted: false }])
  })

  test('resolves the last target at or above the active offset and clamps negative offsets', () => {
    const anchors = [0, 120, 240].map((top, index) => ({
      id: `item-${index}`,
      el: { getBoundingClientRect: () => ({ top }) } as HTMLElement,
    }))
    const viewport = { top: 0, scrollTop: 0, clientHeight: 180, scrollHeight: 600 }

    expect(defaultAnchorActiveResolver({ viewport, anchors, activeOffset: 20 })).toBe('item-0')
    expect(defaultAnchorActiveResolver({ viewport, anchors, activeOffset: 120 })).toBe('item-1')
    expect(defaultAnchorActiveResolver({ viewport, anchors, activeOffset: -20 })).toBe('item-0')
    expect(defaultAnchorActiveResolver({ viewport, anchors: [] })).toBeUndefined()
  })

  test('resolves the final item at the bottom of a scrollable viewport only', () => {
    const anchors = [0, 120, 240].map((top, index) => ({
      id: `item-${index}`,
      el: { getBoundingClientRect: () => ({ top }) } as HTMLElement,
    }))

    expect(
      defaultAnchorActiveResolver({
        viewport: { top: 0, scrollTop: 418, clientHeight: 180, scrollHeight: 600 },
        anchors,
        activeOffset: 0,
      }),
    ).toBe('item-2')
    expect(
      defaultAnchorActiveResolver({
        viewport: { top: 0, scrollTop: 0, clientHeight: 180, scrollHeight: 180 },
        anchors,
        activeOffset: 0,
      }),
    ).toBe('item-0')
  })
})

test.describe('Anchor navigation and active synchronization', () => {
  test('navigates an uncontrolled directory and emits the complete selected item', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, { props: manualProps })
    const container = component.getByTestId('primary-container')

    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'alpha')
    await component.locator(buttonSelector).nth(1).click()

    await expect.poll(() => container.evaluate((el) => el.scrollTop)).toBe(120)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
    expect(await component.getByTestId('selected').textContent()).toBe(JSON.stringify(items[1]))
    await expect(component.getByTestId('events')).toContainText('active:beta')
  })

  test('honors scroll-margin-top when calculating the target scroll position', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, targetScrollMargin: 20 },
    })
    const container = component.getByTestId('primary-container')

    await component.locator(buttonSelector).nth(1).click()
    await expect.poll(() => container.evaluate((el) => el.scrollTop)).toBe(100)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
  })

  test('keeps a controlled active item fixed until the parent updates it', async ({ mount }) => {
    const props = { ...manualProps, controlledActive: true, activeId: 'alpha' }
    const component = await mount(AnchorBehaviorFixture, { props })

    await component.locator(buttonSelector).nth(1).click()
    await expect.poll(() => component.getByTestId('primary-container').evaluate((el) => el.scrollTop)).toBe(120)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'alpha')
    await expect(component.getByTestId('events')).toContainText('active:beta')

    await component.update({ props: { ...props, activeId: 'beta' } })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
  })

  test('selects an item with a missing target without scrolling or changing the active item', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, missingTargetIds: ['gamma'] },
    })
    const container = component.getByTestId('primary-container')

    await component.locator(buttonSelector).nth(2).click()
    await expect(component.getByTestId('selected')).toHaveText(JSON.stringify(items[2]))
    expect(await container.evaluate((el) => el.scrollTop)).toBe(0)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'alpha')
  })

  test('switches the active item at activeOffset and selects the final item at the bottom', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, activeOffset: 20 },
    })
    const container = component.getByTestId('primary-container')

    await container.evaluate((el) => {
      el.scrollTop = 99
    })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'alpha')
    await container.evaluate((el) => {
      el.scrollTop = 100
    })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')

    await container.evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'gamma')
  })

  test('uses document order rather than item order when resolving the active target', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, activeOffset: 20, items: [...items].reverse(), targetItems: items },
    })
    const container = component.getByTestId('primary-container')

    await expect(component.locator(buttonSelector).first()).toHaveAttribute('data-item-id', 'gamma')
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'alpha')
    await container.evaluate((el) => {
      el.scrollTop = 100
    })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
  })

  test('falls back to document scrolling when no scroll container is supplied', async ({ mount, page }) => {
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, useDocumentScroll: true, targetHeight: 400 },
    })
    const targetTops = await page.evaluate(() =>
      Object.fromEntries(
        Array.from(document.querySelectorAll('[data-anchor-id]')).map((el) => [
          el.getAttribute('data-anchor-id'),
          window.scrollY + el.getBoundingClientRect().top,
        ]),
      ),
    )

    await page.evaluate((top) => window.scrollTo({ top, behavior: 'auto' }), targetTops.beta)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
    await component.locator(buttonSelector).first().click()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(targetTops.alpha)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'alpha')
  })

  for (const intent of ['wheel', 'keyboard', 'touch'] as const) {
    test(`releases a programmatic selection lock on ${intent} intent`, async ({ mount, page }) => {
      const component = await mount(AnchorBehaviorFixture, {
        props: { ...manualProps, height: 120, targetHeight: 80 },
      })
      const container = component.getByTestId('primary-container')

      await component.locator(buttonSelector).nth(1).click()
      await expect.poll(() => container.evaluate((el) => el.scrollTop)).toBe(80)
      await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')

      if (intent === 'wheel') {
        await container.hover()
        await page.mouse.wheel(0, 40)
      } else if (intent === 'keyboard') {
        await container.focus()
        await page.keyboard.press('End')
      } else {
        await container.dispatchEvent('touchmove')
        await container.evaluate((el) => {
          el.scrollTop = el.scrollHeight
        })
      }

      await expect.poll(() => container.evaluate((el) => el.scrollTop)).toBe(120)
      await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'gamma')
    })
  }

  for (const { reducedMotion, behavior } of [
    { reducedMotion: 'reduce' as const, behavior: 'auto' },
    { reducedMotion: 'no-preference' as const, behavior: 'smooth' },
  ]) {
    test(`uses ${behavior} scrolling when reduced motion is ${reducedMotion}`, async ({ mount, page }) => {
      await page.emulateMedia({ reducedMotion })
      const component = await mount(AnchorBehaviorFixture, { props: manualProps })
      const container = component.getByTestId('primary-container')
      await container.evaluate((el) => {
        const scrollTo = el.scrollTo.bind(el)
        el.scrollTo = ((options?: ScrollToOptions) => {
          el.dataset.scrollBehavior = options?.behavior
          scrollTo(options)
        }) as typeof el.scrollTo
      })

      await component.locator(buttonSelector).nth(1).click()
      await expect(container).toHaveAttribute('data-scroll-behavior', behavior)
    })
  }

  test('keeps pending navigation stable through intermediate events and editable keydown', async ({ mount, page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const component = await mount(AnchorBehaviorFixture, { props: manualProps })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'alpha')
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    const container = component.getByTestId('primary-container')
    await container.evaluate((el) => {
      el.scrollTo = (() => {}) as typeof el.scrollTo
    })

    await component.locator(buttonSelector).nth(2).click()
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'gamma')
    expect(await container.evaluate((el) => el.scrollTop)).toBe(0)

    await container.dispatchEvent('scroll')
    await page.clock.runFor(20)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'gamma')

    await component.getByTestId('outside-input').focus()
    await page.keyboard.press('End')
    await container.dispatchEvent('scroll')
    await page.clock.runFor(20)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'gamma')

    await page.clock.runFor(2001)
    await container.dispatchEvent('scroll')
    await page.clock.runFor(20)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'alpha')
  })

  test('switches scroll containers without retaining stale listeners or selection state', async ({ mount }) => {
    const props = { ...manualProps, dualContainers: true }
    const component = await mount(AnchorBehaviorFixture, { props })
    const primary = component.getByTestId('primary-container')
    const secondary = component.getByTestId('secondary-container')
    await secondary.evaluate((el) => {
      el.scrollTop = 120
    })

    await component.locator(buttonSelector).nth(2).click()
    await expect.poll(() => primary.evaluate((el) => el.scrollTop)).toBe(180)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'gamma')

    await component.update({ props: { ...props, useSecondContainer: true } })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
    await component.locator(buttonSelector).first().click()
    await expect.poll(() => secondary.evaluate((el) => el.scrollTop)).toBe(0)
    expect(await primary.evaluate((el) => el.scrollTop)).toBe(180)

    await secondary.evaluate((el) => {
      el.scrollTop = 120
    })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
    await primary.evaluate((el) => {
      el.scrollTop = 0
    })
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
  })
})

test.describe('Anchor expansion and search contracts', () => {
  test('keeps manual expansion under external control', async ({ mount, page }) => {
    const props = { ...manualProps, expanded: false }
    const component = await mount(AnchorBehaviorFixture, { props })
    const anchor = component.locator('.tr-anchor')

    await component.locator(buttonSelector).first().hover()
    await expect(anchor).not.toHaveClass(/is-expanded/)
    await expect(component.getByRole('searchbox')).toHaveCount(0)

    await component.update({ props: { ...props, expanded: true } })
    await expect(anchor).toHaveClass(/is-expanded/)
    await expect(component.getByRole('searchbox')).toBeVisible()
    await component.locator(buttonSelector).first().focus()
    await page.keyboard.press('Escape')
    await expect(anchor).toHaveClass(/is-expanded/)
    await page.mouse.move(750, 0)
    await expect(anchor).toHaveClass(/is-expanded/)

    await component.update({ props })
    await expect(anchor).not.toHaveClass(/is-expanded/)
  })

  test('expands immediately with a zero hover delay and emits expansion updates', async ({ mount, page }) => {
    const component = await mount(AnchorBehaviorFixture)
    const anchor = component.locator('.tr-anchor')

    await component.locator(buttonSelector).first().hover()
    await expect(anchor).toHaveClass(/is-expanded/)
    await expect(component.getByTestId('events')).toContainText('expanded:true')
    await page.mouse.move(750, 0)
    await expect(anchor).not.toHaveClass(/is-expanded/)
    await expect(component.getByTestId('events')).toContainText('expanded:false')
  })

  test('keeps hover expansion while search is focused and collapses after focus leaves', async ({ mount, page }) => {
    const component = await mount(AnchorBehaviorFixture)
    const anchor = component.locator('.tr-anchor')

    await component.locator(buttonSelector).first().hover()
    const search = component.getByRole('searchbox')
    await search.click()
    await page.mouse.move(750, 0)
    await expect(anchor).toHaveClass(/is-expanded/)

    await component.getByTestId('outside').click()
    await expect(anchor).not.toHaveClass(/is-expanded/)
  })

  test('filters by label and searchText, trims queries, and highlights only label matches', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, { props: manualProps })
    const search = component.getByRole('searchbox')

    await search.fill(' alpha ')
    await expect(component.locator(buttonSelector)).toHaveCount(2)
    await expect(component.locator(buttonSelector).nth(0)).toHaveAttribute('data-item-id', 'alpha')
    await expect(component.locator(buttonSelector).nth(1)).toHaveAttribute('data-item-id', 'gamma')
    await expect(component.locator(buttonSelector).nth(0).locator('mark')).toHaveText('Alpha')
    await expect(component.locator(buttonSelector).nth(1).locator('mark')).toHaveCount(0)

    await search.fill('   ')
    await expect(component.locator(buttonSelector)).toHaveCount(3)
    await expect(component.locator('mark')).toHaveCount(0)
    await search.fill('ROLLBACK')
    await expect(component.locator(buttonSelector)).toHaveCount(1)
    await expect(component.locator(buttonSelector).first()).toHaveAttribute('data-item-id', 'beta')
    await expect(component.locator('mark')).toHaveCount(0)
  })

  test('uses custom matcher segments and hides non-matching items', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, customMatcher: true },
    })

    await component.getByRole('searchbox').fill('anything')
    await expect(component.locator(buttonSelector)).toHaveCount(2)
    await expect(component.locator(buttonSelector).nth(0)).toContainText('Alpha release (anything)')
    await expect(component.locator(buttonSelector).nth(1)).toContainText('Gamma rollout (anything)')
    await expect(component.locator('mark')).toHaveText(['(anything)', '(anything)'])
  })

  test('emits controlled search updates without filtering until the parent updates the query', async ({ mount }) => {
    const props = { ...manualProps, controlledSearch: true, searchQuery: 'alpha' }
    const component = await mount(AnchorBehaviorFixture, { props })

    await expect(component.locator(buttonSelector)).toHaveCount(2)
    await component.getByRole('searchbox').fill('beta')
    await expect(component.getByTestId('events')).toContainText('query:beta')
    await expect(component.locator(buttonSelector)).toHaveCount(2)

    await component.update({ props: { ...props, searchQuery: 'beta' } })
    await expect(component.locator(buttonSelector)).toHaveCount(1)
    await expect(component.locator(buttonSelector).first()).toHaveAttribute('data-item-id', 'beta')
  })

  for (const clearOnCollapse of [false, true]) {
    test(`${
      clearOnCollapse ? 'clears' : 'retains'
    } an uncontrolled query on collapse when clearOnCollapse is ${clearOnCollapse}`, async ({ mount }) => {
      const component = await mount(AnchorBehaviorFixture, { props: { clearOnCollapse } })

      await component.locator(buttonSelector).first().hover()
      await component.getByRole('searchbox').fill('beta')
      await expect(component.locator(buttonSelector)).toHaveCount(1)
      await component.getByTestId('outside').click()
      await expect(component.locator('.tr-anchor')).not.toHaveClass(/is-expanded/)

      await component.locator(buttonSelector).first().hover()
      await expect(component.locator('.tr-anchor')).toHaveClass(/is-expanded/)
      await expect(component.getByRole('searchbox')).toHaveValue(clearOnCollapse ? '' : 'beta')
      await expect(component.locator(buttonSelector)).toHaveCount(clearOnCollapse ? 3 : 1)
    })
  }

  test('renders configurable empty feedback and omits search when it is not configured', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, emptyText: 'Nothing matched' },
    })
    const empty = component.locator('.tr-anchor__empty')

    await component.getByRole('searchbox').fill('no such section')
    await expect(component.locator(buttonSelector)).toHaveCount(0)
    await expect(empty).toHaveText('Nothing matched')
    await expect(empty).toHaveAttribute('aria-live', 'polite')

    await component.getByRole('searchbox').fill('')
    await expect(component.locator(buttonSelector)).toHaveCount(3)
    await component.update({ props: { ...manualProps, search: false } })
    await expect(component.getByRole('searchbox')).toHaveCount(0)
    await expect(component.locator(buttonSelector)).toHaveCount(3)
    await expect(empty).toHaveCount(0)
  })
})

test.describe('Anchor keyboard, slots, and lifecycle', () => {
  test('clamps keyboard navigation, supports Space and Enter, and maintains roving tabindex', async ({
    mount,
    page,
  }) => {
    const component = await mount(AnchorBehaviorFixture, { props: manualProps })
    const buttons = component.locator(buttonSelector)

    await buttons.first().focus()
    await page.keyboard.press('ArrowUp')
    await expect(buttons.first()).toBeFocused()
    await page.keyboard.press('Space')
    await expect(component.getByTestId('selected')).toHaveText(JSON.stringify(items[0]))

    await page.keyboard.press('End')
    await expect(buttons.last()).toBeFocused()
    await expect(buttons.last()).toHaveAttribute('tabindex', '0')
    await expect(buttons.first()).toHaveAttribute('tabindex', '-1')
    await page.keyboard.press('ArrowDown')
    await expect(buttons.last()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(component.getByTestId('selected')).toHaveText(JSON.stringify(items[2]))
  })

  test('navigates and activates the focused item within filtered results', async ({ mount, page }) => {
    const component = await mount(AnchorBehaviorFixture, { props: manualProps })
    const buttons = component.locator(buttonSelector)

    await component.getByRole('searchbox').fill('alpha')
    await expect(buttons).toHaveCount(2)
    await buttons.first().focus()
    await page.keyboard.press('ArrowDown')
    await expect(buttons.nth(1)).toBeFocused()
    await expect(buttons.nth(1)).toHaveAttribute('data-item-id', 'gamma')
    await page.keyboard.press('Enter')
    await expect(component.getByTestId('selected')).toHaveText(JSON.stringify(items[2]))
  })

  test('passes item, marker, search, and empty slot contracts', async ({ mount }) => {
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, customSlots: true, controlledActive: true, activeId: 'beta' },
    })
    const alpha = component.locator(`${buttonSelector}[data-item-id="alpha"]`)
    const beta = component.locator(`${buttonSelector}[data-item-id="beta"]`)

    await expect(alpha.getByTestId('custom-item')).toHaveAttribute('data-active', 'false')
    await expect(alpha.getByTestId('custom-item')).toHaveAttribute('data-expanded', 'true')
    await expect(alpha.getByTestId('custom-item')).toHaveAttribute('data-highlighted', 'false')
    await expect(beta.getByTestId('custom-item')).toHaveAttribute('data-active', 'true')
    await expect(beta.getByTestId('custom-item')).toHaveAttribute('data-highlighted', 'true')
    await expect(beta.getByTestId('custom-marker')).toHaveAttribute('data-active', 'true')
    await expect(component.getByTestId('custom-search-state')).toHaveText('|Find a section')

    await component.getByTestId('custom-search-set').click()
    await expect(component.locator(buttonSelector)).toHaveCount(1)
    await expect(component.getByTestId('custom-search-state')).toHaveText('beta|Find a section')
    const segments = JSON.parse((await beta.getByTestId('custom-item').getAttribute('data-segments'))!)
    expect(segments).toEqual([
      { text: 'Beta', highlighted: true },
      { text: ' testing', highlighted: false },
    ])

    await component.getByTestId('custom-search').fill('missing')
    await expect(component.getByTestId('custom-empty')).toHaveText('Custom empty result')
    await expect(component.locator(buttonSelector)).toHaveCount(0)
  })

  test('hides for an empty item list and renders again when items are restored', async ({ mount }) => {
    const props = { ...manualProps, items: [] as AnchorItem[] }
    const component = await mount(AnchorBehaviorFixture, { props })

    await expect(component.locator('.tr-anchor')).toHaveCount(0)
    await component.update({ props: { ...props, items } })
    await expect(component.locator('.tr-anchor')).toBeVisible()
    await expect(component.locator(buttonSelector)).toHaveCount(3)
  })

  test('resolves a new active item when the current item is removed', async ({ mount }) => {
    const props = { ...manualProps, items }
    const component = await mount(AnchorBehaviorFixture, { props })

    await component.locator(buttonSelector).nth(2).click()
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'gamma')
    await component.update({ props: { ...props, items: items.slice(0, 2) } })
    await expect(component.locator(buttonSelector)).toHaveCount(2)
    await expect(component.locator('[aria-current="location"]')).toHaveAttribute('data-item-id', 'beta')
  })

  test('uses custom tooltip text, honors delay, and suppresses tooltips for short labels', async ({ mount, page }) => {
    const tooltipItems: AnchorItem[] = [
      {
        id: 'long',
        label: 'A very long directory label that cannot fit inside the expanded panel',
        tooltipText: 'Custom tooltip details',
      },
      { id: 'short', label: 'Short' },
    ]
    const component = await mount(AnchorBehaviorFixture, {
      props: { ...manualProps, items: tooltipItems, placement: 'left', tooltipDelay: 200 },
    })
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    const long = component.locator(buttonSelector).first()

    await long.hover()
    await page.clock.runFor(199)
    await expect(component.getByRole('tooltip')).toHaveCount(0)
    await page.clock.runFor(1)
    await page.clock.runFor(20)
    const tooltip = component.getByRole('tooltip')
    await expect(tooltip).toHaveText('Custom tooltip details')
    const overlay = (await component.getByTestId('anchor-overlay').boundingBox())!
    const tip = (await tooltip.boundingBox())!
    expect(tip.x).toBeGreaterThanOrEqual(overlay.x + overlay.width)

    await component.locator(buttonSelector).nth(1).hover()
    await page.clock.runFor(300)
    await expect(component.getByRole('tooltip')).toHaveCount(0)
  })

  test('normalizes feedback classes, resets timers, and cleans up on updates and unmount', async ({ mount, page }) => {
    const props = {
      ...manualProps,
      targetFeedbackClass: '  flash   flash-alt  ',
      targetFeedbackDuration: 500,
    }
    const component = await mount(AnchorBehaviorFixture, { props })
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    const alpha = component.locator('[data-anchor-id="alpha"]')
    const beta = component.locator('[data-anchor-id="beta"]')

    await component.locator(buttonSelector).first().click()
    await expect(alpha).toHaveClass(/flash/)
    await expect(alpha).toHaveClass(/flash-alt/)
    await page.clock.runFor(100)
    await component.locator(buttonSelector).nth(1).click()
    await expect(alpha).not.toHaveClass(/flash/)
    await expect(beta).toHaveClass(/flash/)
    await expect(beta).toHaveClass(/flash-alt/)
    await page.clock.runFor(499)
    await expect(beta).toHaveClass(/flash/)
    await page.clock.runFor(1)
    await expect(beta).not.toHaveClass(/flash/)

    await component.locator(buttonSelector).first().click()
    await expect(alpha).toHaveClass(/flash/)
    const updatedProps = { ...props, targetFeedbackClass: 'replacement' }
    await component.update({ props: updatedProps })
    await expect(alpha).not.toHaveClass(/flash/)
    await expect(alpha).not.toHaveClass(/flash-alt/)

    await component.locator(buttonSelector).first().click()
    await expect(alpha).toHaveClass(/replacement/)
    await component.update({ props: { ...updatedProps, showAnchor: false } })
    await expect(component.locator('.tr-anchor')).toHaveCount(0)
    await expect(alpha).not.toHaveClass(/replacement/)
  })
})
