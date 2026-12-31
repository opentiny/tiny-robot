import { expect, test, type Page } from '@playwright/test'

export type VisualTheme = 'light' | 'dark'
export type VisualViewport = 'desktop' | 'mobile'
export type VisualFramework = 'vue' | 'react' | 'angular'
export type VisualGroup = 'basic' | 'chat-core' | 'layout-nav' | 'extensions' | 'vanilla-and-chat'

export interface VisualScenario {
  readonly group: VisualGroup
  readonly component: string
  readonly scenario: string
  readonly themes: readonly VisualTheme[]
  readonly viewports: readonly VisualViewport[]
  readonly frameworks: readonly VisualFramework[]
  /**
   * `'root'` captures `[data-testid="visual-root"]` (default for inline components).
   * `'page'` captures the full viewport so Teleported/fixed overlays, popovers, and shadows are included.
   */
  readonly captureTarget?: 'root' | 'page'
  /**
   * Optional inputs to fill (and blur) before assertions and capture (e.g. search filter scenarios).
   */
  readonly fillInputs?: ReadonlyArray<{ readonly testId: string; readonly value: string }>
  /**
   * Optional text markers that must be visible inside the stage before taking a screenshot,
   * ensuring custom slots or dynamic content actually rendered.
   */
  readonly assertVisibleText?: readonly string[]
  /**
   * Optional text markers that must NOT be rendered in the stage before capture (e.g. filtered-out items).
   */
  readonly assertHiddenText?: readonly string[]
  /**
   * Optional CSS selectors that must be visible before capture (e.g. async Markdown code blocks or alert roles).
   */
  readonly assertVisibleSelectors?: readonly string[]
  /**
   * Optional exact occurrence counts for text markers (e.g. ensuring a single word counter renders).
   */
  readonly assertTextCounts?: Readonly<Record<string, number>>
  /**
   * Optional text markers whose bounding box must be fully contained inside the viewport (ratio: 1)
   * before taking a screenshot (e.g. fixed-position container footers).
   */
  readonly assertInViewportText?: readonly string[]
  /**
   * Optional CSS selectors whose elements must be 100% inside the viewport (ratio: 1) across all viewports.
   */
  readonly assertFullViewportSelectors?: readonly string[]
  readonly prepare?: (page: Page) => Promise<void>
  readonly pendingBaseline?: true
}

export const VISUAL_VIEWPORTS: Record<VisualViewport, { width: number; height: number }> = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 375, height: 812 },
}

export function buildSnapshotFileName(scenario: string, theme: VisualTheme, viewport: VisualViewport): string {
  const parts = [scenario]
  if (theme === 'dark') parts.push('dark')
  if (viewport === 'mobile') parts.push('mobile')
  return `${parts.join('.')}.png`
}

async function assertAnchorInCapture(page: Page) {
  const root = page.getByTestId('visual-root')
  const panel = root.getByTestId('anchor-overlay')
  await expect(panel.getByRole('button')).toHaveCount(4)
  await expect
    .poll(async () => {
      const bounds = await root.boundingBox()
      const box = await panel.boundingBox()
      return (
        !!bounds &&
        !!box &&
        box.x >= bounds.x &&
        box.y >= bounds.y &&
        box.x + box.width <= bounds.x + bounds.width &&
        box.y + box.height <= bounds.y + bounds.height
      )
    })
    .toBe(true)
  return root
}

async function prepareLayoutAsideToggleStates(page: Page): Promise<void> {
  const root = page.getByTestId('visual-root')
  await expect(root).toBeInViewport({ ratio: 1 })
  await expect(root.getByRole('button')).toHaveCount(8)

  for (const state of ['expanded', 'collapsed'] as const) {
    const surface = root.getByTestId(`layout-toggle-${state}`)
    await expect(surface).toBeVisible()
    await expect(surface).toBeInViewport({ ratio: 1 })
    const names =
      state === 'expanded' ? ['Collapse navigation', 'Hide side panel'] : ['Expand navigation', 'Show side panel']

    for (const disabled of [false, true]) {
      const group = surface.getByRole('group', { name: disabled ? 'Disabled toggles' : 'Enabled toggles', exact: true })
      await expect(group.getByRole('button')).toHaveCount(2)
      for (const name of names) {
        const button = group.getByRole('button', { name, exact: true })
        await expect(button).toBeVisible()
        if (disabled) {
          await expect(button).toBeDisabled()
        } else {
          await expect(button).toBeEnabled()
        }
        await expect(button).toBeInViewport({ ratio: 1 })
      }
    }
  }
  expect(await root.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
    await root.evaluate((element) => element.clientWidth),
  )
}

async function assertLayoutProxyScrollbarGeometry(page: Page): Promise<void> {
  const root = page.getByTestId('visual-root')
  const target = root.getByTestId('layout-proxy-scroll-target')
  const track = root.locator('[data-tr-layout-scrollbar]')
  const thumb = root.locator('[data-tr-layout-scrollbar-thumb]')

  for (const element of [root, target, track]) {
    await expect(element).toBeVisible()
    await expect(element).toBeInViewport({ ratio: 1 })
  }
  // Fractional thumb sizes can round IntersectionObserver's ratio below 1; check its full bounds below.
  await expect(thumb).toBeVisible()
  await expect(thumb).toBeInViewport()

  // Metrics update on animation frames; wait for the actual thumb geometry to match the scroll host.
  await expect(async () => {
    const metrics = await target.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      scrollTop: element.scrollTop,
    }))
    const targetBox = (await target.boundingBox())!
    const trackBox = (await track.boundingBox())!
    const thumbBox = (await thumb.boundingBox())!
    const scrollRange = metrics.scrollHeight - metrics.clientHeight
    const expectedHeight = Math.max(36, (metrics.clientHeight / metrics.scrollHeight) * trackBox.height)
    const expectedOffset = (metrics.scrollTop / scrollRange) * (trackBox.height - expectedHeight)

    expect(scrollRange).toBeGreaterThan(0)
    expect(expectedHeight).toBeLessThan(trackBox.height)
    expect(
      Math.abs(thumbBox.height - expectedHeight),
      'Thumb height must match the visible content ratio',
    ).toBeLessThanOrEqual(1)
    expect(
      Math.abs(thumbBox.y - trackBox.y - expectedOffset),
      'Thumb position must match the scroll position',
    ).toBeLessThanOrEqual(1)
    expect(trackBox.x).toBeGreaterThanOrEqual(targetBox.x)
    expect(trackBox.y).toBeGreaterThanOrEqual(targetBox.y)
    expect(trackBox.x + trackBox.width).toBeLessThanOrEqual(targetBox.x + targetBox.width)
    expect(trackBox.y + trackBox.height).toBeLessThanOrEqual(targetBox.y + targetBox.height)
    expect(thumbBox.x).toBeGreaterThanOrEqual(trackBox.x)
    expect(thumbBox.y).toBeGreaterThanOrEqual(trackBox.y)
    expect(thumbBox.x + thumbBox.width).toBeLessThanOrEqual(trackBox.x + trackBox.width)
    expect(thumbBox.y + thumbBox.height).toBeLessThanOrEqual(trackBox.y + trackBox.height)
  }).toPass({ timeout: 5_000 })
}

async function prepareLayoutProxyScrollbarVisible(page: Page): Promise<void> {
  const root = page.getByTestId('visual-root')
  const surface = root.getByTestId('layout-proxy-scrollbar-surface')
  const target = root.getByTestId('layout-proxy-scroll-target')
  const track = root.locator('[data-tr-layout-scrollbar]')

  await expect(surface).toBeVisible()
  await expect(target).toBeVisible()
  await target.evaluate((element) => {
    element.scrollTop = (element.scrollHeight - element.clientHeight) / 2
    element.dispatchEvent(new Event('scroll', { bubbles: true }))
  })
  await target.hover()

  await expect(track).toBeVisible()
  await expect(track).toHaveCSS('opacity', '1')
  await expect
    .poll(() =>
      target.evaluate((element) => Math.abs(element.scrollTop - (element.scrollHeight - element.clientHeight) / 2)),
    )
    .toBeLessThanOrEqual(1)
  await assertLayoutProxyScrollbarGeometry(page)
}

async function prepareLayoutProxyScrollbarDragging(page: Page): Promise<void> {
  await prepareLayoutProxyScrollbarVisible(page)

  const surface = page.getByTestId('layout-proxy-scrollbar-surface')
  const target = page.getByTestId('layout-proxy-scroll-target')
  const track = page.locator('[data-tr-layout-scrollbar]')
  const thumb = page.locator('[data-tr-layout-scrollbar-thumb]')
  const beforeScrollTop = await target.evaluate((element) => element.scrollTop)
  const beforeBox = await thumb.boundingBox()
  expect(beforeBox).not.toBeNull()
  const trackBox = (await track.boundingBox())!
  const scrollRange = await target.evaluate((element) => element.scrollHeight - element.clientHeight)
  const dragDistance = 48
  const expectedScrollTop = beforeScrollTop + (dragDistance / (trackBox.height - beforeBox!.height)) * scrollRange

  const startX = beforeBox!.x + beforeBox!.width / 2
  const startY = beforeBox!.y + beforeBox!.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX, startY + dragDistance, { steps: 6 })

  await expect(thumb).toHaveCSS('cursor', 'grabbing')
  await expect(page.locator('body')).toHaveCSS('cursor', 'grabbing')
  await expect(page.locator('body')).toHaveCSS('user-select', 'none')
  await expect
    .poll(async () => Math.abs((await target.evaluate((element) => element.scrollTop)) - expectedScrollTop))
    .toBeLessThanOrEqual(1)
  await expect
    .poll(async () => Math.abs((await thumb.boundingBox())!.y - beforeBox!.y - dragDistance))
    .toBeLessThanOrEqual(1)
  await assertLayoutProxyScrollbarGeometry(page)

  const activeColor = await surface.evaluate((element) => {
    const probe = document.createElement('span')
    probe.style.backgroundColor = 'var(--tr-layout-main-scrollbar-thumb-bg-active)'
    probe.style.position = 'absolute'
    probe.style.visibility = 'hidden'
    element.append(probe)
    const color = getComputedStyle(probe).backgroundColor
    probe.remove()
    return color
  })
  await expect(thumb).toHaveCSS('background-color', activeColor)
}

/**
 * Single source of truth for TinyRobot's cross-framework visual baseline matrix.
 * As components are migrated to React 18 and Angular 20, append `'react'` and `'angular'`
 * to each component's `frameworks` array so all stacks validate against the shared baseline.
 */
export const VISUAL_SCENARIOS: readonly VisualScenario[] = [
  // ===== Basic & Infrastructure =====
  {
    group: 'basic',
    component: 'infrastructure',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
  },
  {
    group: 'basic',
    component: 'welcome',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'basic',
    component: 'welcome',
    scenario: 'with-extra',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'basic',
    component: 'prompts',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'basic',
    component: 'prompts',
    scenario: 'vertical-disabled',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'basic',
    component: 'icon-button',
    scenario: 'variants',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
  },
  {
    group: 'basic',
    component: 'feedback',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'basic',
    component: 'feedback',
    scenario: 'expanded',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'basic',
    component: 'anchor',
    scenario: 'default',
    prepare: async (page) => {
      await assertAnchorInCapture(page)
    },
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
  },
  {
    group: 'basic',
    component: 'anchor',
    scenario: 'positioned',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue', 'react', 'angular'],
    prepare: async (page) => {
      const root = await assertAnchorInCapture(page)
      await test.info().attach('anchor-positioned', { body: await root.screenshot(), contentType: 'image/png' })
    },
  },
  {
    group: 'basic',
    component: 'theme-provider',
    scenario: 'scoped',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
  },

  // ===== Chat Core =====
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'basic-roles',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'markdown-code',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
    assertVisibleText: ['视觉测试核心约束', 'toHaveScreenshot'],
    assertVisibleSelectors: ['[data-type="markdown"] h3', '[data-type="markdown"] pre code'],
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'markdown-code',
    themes: ['light', 'dark'],
    viewports: ['mobile'],
    frameworks: ['vue'],
    assertFullViewportSelectors: ['[data-type="markdown"] pre'],
    assertVisibleText: ['toHaveScreenshot'],
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'tool-call',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'loading-error',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue', 'react', 'angular'],
    assertVisibleText: ['模型响应超时，请稍后重试。'],
    assertVisibleSelectors: ['[role="alert"]'],
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'mixed-roles',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
    assertVisibleSelectors: [
      '[data-placement="end"] img[alt="User"]',
      '[data-placement="start"] img[alt="AI"]',
      '[data-box-type="image"] img[alt="封面预览"]',
    ],
    assertVisibleText: ['春季旅行指南'],
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'reasoning',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    assertVisibleText: ['已思考', '整理本周日程，核对会议时间。', '周三下午可以安排会议。'],
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'multipart',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    assertVisibleText: ['先核对会议室的可用时段。', '周三下午有空闲会议室。', '已调用', '已预订三楼会议室。'],
    assertInViewportText: ['查询结果', '预订结果', '邀请发送失败，请重试。'],
    assertTextCounts: { 已思考: 1, 查找会议室: 1, '邀请发送失败，请重试。': 1 },
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'approval',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    assertVisibleText: ['是否允许检查样式包？', '等待确认', '允许', '拒绝', '@opentiny/tiny-robot-styles'],
  },
  {
    group: 'chat-core',
    component: 'bubble',
    scenario: 'ask-user',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    assertVisibleText: ['请选择会议时间', '周三下午', '周四上午', '提交'],
  },
  {
    group: 'chat-core',
    component: 'sender',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'chat-core',
    component: 'sender',
    scenario: 'multiline-actions',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    assertVisibleText: ['深度思考', '联网搜索'],
    assertTextCounts: { '36/200': 1 },
  },
  {
    group: 'chat-core',
    component: 'sender',
    scenario: 'disabled',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'chat-core',
    component: 'sender',
    scenario: 'loading',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'chat-core',
    component: 'sender',
    scenario: 'header-footer-template',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
    assertVisibleText: ['已接入 MCP', 'packages/styles/src/tokens/variables.css'],
  },
  {
    group: 'chat-core',
    component: 'sender',
    scenario: 'action-states',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
    pendingBaseline: true,
    assertVisibleText: ['附件和禁用操作', '录制中'],
    async prepare(page) {
      await expect(page.getByRole('button', { name: '禁用上传' })).toBeDisabled()
      await page.getByRole('group', { name: '语音输入' }).getByRole('button').click()
    },
  },
  {
    group: 'chat-core',
    component: 'attachments',
    scenario: 'files-and-status',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
  },
  {
    group: 'chat-core',
    component: 'attachments',
    scenario: 'no-wrap-end',
    themes: ['light', 'dark'],
    viewports: ['mobile'],
    frameworks: ['vue', 'react', 'angular'],
    pendingBaseline: true,
    assertInViewportText: ['quarterly-accounting-report-with-a-long-filename.pdf', '上传失败', '重试'],
    async prepare(page) {
      const host = page.getByTestId('attachment-host')
      const list = host.locator('[data-file-type]').first().locator('..')
      const width = (await host.boundingBox())?.width
      expect(width).toBe(285)
      expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0)
      await list.evaluate((el) => {
        el.scrollLeft = el.scrollWidth
      })
      await expect.poll(() => list.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft)).toBe(0)
      await expect(list.locator('[data-file-type]').last()).toBeInViewport({ ratio: 1 })
      expect((await host.boundingBox())?.width).toBe(width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(VISUAL_VIEWPORTS.mobile.width)
    },
  },
  {
    group: 'chat-core',
    component: 'suggestion-pills',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'chat-core',
    component: 'suggestion-pills',
    scenario: 'expanded',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'chat-core',
    component: 'suggestion-popover',
    scenario: 'open-list',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    captureTarget: 'page',
  },
  {
    group: 'chat-core',
    component: 'suggestion-popover',
    scenario: 'empty-loading',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
    captureTarget: 'page',
  },
  {
    group: 'chat-core',
    component: 'dropdown-menu',
    scenario: 'open',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    captureTarget: 'page',
  },

  // ===== Layout & Navigation =====
  {
    group: 'layout-nav',
    component: 'history',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'layout-nav',
    component: 'history',
    scenario: 'empty',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'layout-nav',
    component: 'container',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    captureTarget: 'page',
    assertInViewportText: ['容器主体区域', '底部操作栏插槽'],
  },
  {
    group: 'layout-nav',
    component: 'layout',
    scenario: 'expanded',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'layout-nav',
    component: 'layout',
    scenario: 'collapsed',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'layout-nav',
    component: 'layout-aside-toggle',
    scenario: 'states',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    prepare: prepareLayoutAsideToggleStates,
  },
  {
    group: 'layout-nav',
    component: 'layout-proxy-scrollbar',
    scenario: 'visible',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    prepare: prepareLayoutProxyScrollbarVisible,
  },
  {
    group: 'layout-nav',
    component: 'layout-proxy-scrollbar',
    scenario: 'dragging',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
    prepare: prepareLayoutProxyScrollbarDragging,
  },
  {
    group: 'layout-nav',
    component: 'drag-overlay',
    scenario: 'active',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
    assertVisibleText: ['释放文件以上传'],
  },

  // ===== Model & Extensions (MCP / Skill) =====
  {
    group: 'extensions',
    component: 'model-selector',
    scenario: 'trigger',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue', 'react', 'angular'],
  },
  {
    group: 'extensions',
    component: 'model-selector',
    scenario: 'open-panel',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue', 'react', 'angular'],
    captureTarget: 'page',
  },
  {
    group: 'extensions',
    component: 'mcp-server-picker',
    scenario: 'installed',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    captureTarget: 'page',
    assertFullViewportSelectors: ['.mcp-server-picker', '.mcp-server-picker__header-right-close'],
  },
  {
    group: 'extensions',
    component: 'mcp-server-picker',
    scenario: 'market-empty',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
    captureTarget: 'page',
    assertFullViewportSelectors: ['.mcp-server-picker', '.mcp-server-picker__header-right-close'],
  },
  {
    group: 'extensions',
    component: 'mcp-add-form',
    scenario: 'form-mode',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'extensions',
    component: 'mcp-add-form',
    scenario: 'code-mode',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'extensions',
    component: 'extension-manager',
    scenario: 'grid',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'extensions',
    component: 'extension-manager',
    scenario: 'filtered',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
    fillInputs: [{ testId: 'filter-search', value: 'Playwright' }],
    assertVisibleText: ['Playwright Visual MCP'],
    assertHiddenText: ['Git Workspace MCP'],
  },
  {
    group: 'extensions',
    component: 'mcp-extension-form',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'extensions',
    component: 'mcp-extension-detail',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'extensions',
    component: 'skill-import-form',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
  {
    group: 'extensions',
    component: 'skill-extension-detail',
    scenario: 'default',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },

  // ===== Vanilla & Chat Suite =====
  {
    group: 'vanilla-and-chat',
    component: 'quick-assist',
    scenario: 'panel-open',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
    captureTarget: 'page',
  },
  {
    group: 'vanilla-and-chat',
    component: 'chat',
    scenario: 'empty',
    themes: ['light', 'dark'],
    viewports: ['desktop'],
    frameworks: ['vue'],
  },
  {
    group: 'vanilla-and-chat',
    component: 'chat',
    scenario: 'conversation',
    themes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    frameworks: ['vue'],
  },
]
