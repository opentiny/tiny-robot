import { expect, test } from '@playwright/test'

test.describe('Trace vanilla component', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/trace.html')
    await page.waitForFunction(() => !!window.traceFixture)
  })

  test('selects timeline segments and message rows with button semantics', async ({ page }) => {
    const segments = page.locator('.tr-trajectory__segment')
    const rows = page.locator('.tr-trajectory__item')

    await expect(segments).toHaveCount(4)
    await expect(rows).toHaveCount(4)
    await expect(page.locator('.tr-trajectory__list')).not.toHaveAttribute('role', 'listbox')
    await expect(segments.first()).toHaveAttribute('aria-pressed', 'false')
    await expect(rows.first()).toHaveAttribute('aria-pressed', 'false')
    await expect(segments.first()).toHaveClass(/is-lane-start/)
    await expect(segments.last()).toHaveClass(/is-lane-end/)

    await segments.nth(1).click()
    await expect(segments.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await expect(rows.nth(1)).toHaveAttribute('aria-pressed', 'true')

    await rows.nth(2).click()
    await expect(segments.nth(2)).toHaveAttribute('aria-pressed', 'true')
    await expect(rows.nth(2)).toHaveAttribute('aria-pressed', 'true')
  })

  test('shows structured details for the selected record', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        {
          id: 'read-file',
          type: 'tool_call',
          label: 'tool_call',
          message: 'Read the project README',
          startTime: 1000,
          endTime: 2250,
          details: {
            status: 'success',
            model: 'DeepSeek-V3',
            request: { endpoint: '/orders/TR-1001' },
            tool: {
              name: 'read_file',
              input: { path: 'README.md' },
              output: { lines: 42 },
            },
            input: { path: 'README.md' },
            output: { lines: 42 },
            usage: { inputTokens: 120, outputTokens: 35 },
          },
          meta: { requestId: 'req-1' },
        },
      ])
    })

    await page.locator('.tr-trajectory__item').click()
    const details = page.locator('.tr-trajectory__details')
    await expect(details).toBeVisible()
    await expect(details).toContainText('Read the project README')
    await expect(details).toContainText('1.25 秒')
    await expect(details).toContainText('read_file')
    await expect(details).toContainText('README.md')
    await expect(details).toContainText('42')
    await expect(details).toContainText('DeepSeek-V3')
    await expect(details).toContainText('/orders/TR-1001')
    await expect(details).not.toContainText('Meta · requestId')
    await expect(details.getByRole('button', { name: '请求内容' })).toHaveCount(0)

    const layout = await page.evaluate(() => {
      const axis = document.querySelector<HTMLElement>('.tr-trajectory__axis')!.getBoundingClientRect()
      const list = document.querySelector<HTMLElement>('.tr-trajectory__list')!.getBoundingClientRect()
      const detail = document.querySelector<HTMLElement>('.tr-trajectory__details')!.getBoundingClientRect()
      return {
        axisLeft: axis.left,
        axisRight: axis.right,
        listLeft: list.left,
        listRight: list.right,
        detailLeft: detail.left,
      }
    })
    expect(layout.axisLeft).toBeCloseTo(layout.listLeft, 0)
    expect(layout.axisRight).toBeCloseTo(layout.listRight, 0)
    expect(layout.detailLeft).toBeGreaterThanOrEqual(layout.listRight - 1)
    const detailSizing = await details.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        height: element.getBoundingClientRect().height,
        overflowY: style.overflowY,
        borderLeftWidth: style.borderLeftWidth,
      }
    })
    expect(detailSizing.height).toBeLessThanOrEqual(460)
    expect(detailSizing.overflowY).toBe('hidden')
    expect(detailSizing.borderLeftWidth).toBe('1px')
    const bodySizing = await details.locator('.tr-trajectory__details-body').evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        overflowY: style.overflowY,
        headerHeight: element.previousElementSibling?.getBoundingClientRect().height,
      }
    })
    expect(bodySizing.overflowY).toBe('auto')
    expect(bodySizing.headerHeight).toBeGreaterThan(0)

    await page.getByRole('button', { name: '预览' }).click()
    await expect(page.locator('.tr-trajectory__detail-preview')).toBeHidden()

    await page.getByRole('button', { name: '关闭详情' }).click()
    await expect(details).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__item')).toHaveAttribute('aria-pressed', 'false')
  })

  test('shows request details once when no source is provided', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        {
          id: 'request-only',
          type: 'info',
          message: 'request only',
          startTime: 0,
          endTime: 100,
          details: { request: { endpoint: '/orders/TR-1001', method: 'GET' } },
        },
      ])
    })
    await page.locator('.tr-trajectory__item').click()
    const details = page.locator('.tr-trajectory__details')
    await expect(details.locator('.tr-trajectory__detail-field').filter({ hasText: '来源' })).toContainText('info')
    await expect(details.locator('.tr-trajectory__detail-field').filter({ hasText: '请求' })).toHaveCount(1)
    await expect(details).not.toContainText('来源请求 #')
  })

  test('preserves detail collapse, scroll, and focus for an updated record', async ({ page }) => {
    const longPreview = 'first preview '.repeat(500)
    await page.evaluate((preview) => {
      window.traceFixture.trace.setItems([
        {
          id: 'detail-state',
          type: 'info',
          message: 'detail state',
          startTime: 0,
          endTime: 100,
          details: { preview, input: { value: preview }, output: { value: preview } },
        },
      ])
      window.traceFixture.trace.select('detail-state')
    }, longPreview)

    const previewToggle = page.locator('.tr-trajectory__detail-section-toggle').first()
    await previewToggle.click()
    const scrollTop = await page.locator('.tr-trajectory__details-body').evaluate((element) => {
      element.scrollTop = element.scrollHeight
      return element.scrollTop
    })
    expect(scrollTop).toBeGreaterThan(0)
    await expect(previewToggle).toBeFocused()

    await page.evaluate((preview) => {
      window.traceFixture.trace.setItems([
        {
          id: 'detail-state',
          type: 'info',
          message: 'detail state updated',
          startTime: 0,
          endTime: 100,
          details: { preview, input: { value: preview }, output: { value: preview } },
        },
      ])
    }, 'latest preview '.repeat(500))

    await expect(page.locator('.tr-trajectory__details')).toContainText('latest preview')
    await expect(page.locator('.tr-trajectory__detail-preview')).toBeHidden()
    await expect(page.locator('.tr-trajectory__detail-section-toggle').first()).toBeFocused()
    expect(await page.locator('.tr-trajectory__details-body').evaluate((element) => element.scrollTop)).toBeGreaterThan(
      0,
    )

    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        {
          id: 'detail-state',
          type: 'info',
          message: 'detail state updated again',
          startTime: 0,
          endTime: 100,
          details: { preview: 'state preview', input: { value: 'state' }, output: { value: 'state' } },
        },
        {
          id: 'detail-other',
          type: 'success',
          message: 'other detail state',
          startTime: 100,
          endTime: 200,
          details: { preview: 'other preview' },
        },
      ])
      window.traceFixture.trace.select('detail-other')
    })
    await expect(page.locator('.tr-trajectory__details')).toContainText('other preview')
    await expect(page.locator('.tr-trajectory__detail-preview')).toBeVisible()
  })

  test('shows actual timing in details when idle time is compacted', async ({ page }) => {
    await page.evaluate(() => window.traceFixture.trace.updateOptions({ axis: { compact: true } }))
    await page.evaluate(() =>
      window.traceFixture.trace.setItems([
        {
          id: 'compressed',
          type: 'info',
          message: 'compressed display',
          startTime: 10000,
          endTime: 10500,
        },
      ]),
    )
    await page.getByRole('button', { name: /^info compressed display/ }).click()
    const details = page.getByRole('region', { name: 'Selected trajectory details' })
    await expect(details).toContainText('+10.00 秒')
    await expect(details).toContainText('500 毫秒')
  })

  test('renders custom details content when configured', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.updateOptions({
        renderDetails: ({ document, item }) => {
          const content = document.createElement('div')
          content.dataset.testid = 'custom-trace-details'
          content.textContent = `custom:${item.id}`
          return content
        },
      })
      window.traceFixture.trace.setItems([
        {
          id: 'custom-details',
          type: 'info',
          message: 'Custom details record',
          startTime: 1000,
          endTime: 1200,
          details: { source: 'default source', model: 'default model' },
        },
      ])
      window.traceFixture.trace.select('custom-details')
    })

    const details = page.locator('.tr-trajectory__details')
    await expect(details.locator('[data-testid="custom-trace-details"]')).toHaveText('custom:custom-details')
    await expect(details).not.toContainText('default source')
    await expect(details).not.toContainText('default model')
  })

  test('keeps cyclic tool details renderable while deduplicating values', async ({ page }) => {
    await page.evaluate(() => {
      const circular: Record<string, unknown> = {}
      circular.self = circular
      window.traceFixture.trace.setItems([
        {
          id: 'cyclic-tool',
          type: 'tool_call',
          label: 'tool_call',
          message: 'Cyclic tool input',
          startTime: 1000,
          endTime: 1200,
          details: {
            tool: { name: 'inspect', input: circular },
            input: circular,
          },
        },
      ])
      window.traceFixture.trace.select('cyclic-tool')
    })

    await expect(page.locator('.tr-trajectory__details')).toBeVisible()
    await expect(page.locator('.tr-trajectory__error')).toHaveCount(0)
  })

  test('shows and selects input points on the same lane as execution phases', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.items = [
        {
          id: 'welcome',
          type: 'info',
          label: '助手',
          message: '欢迎提供接口数据',
          startTime: 1000,
          endTime: 1000,
        },
        {
          id: 'question',
          type: 'info',
          label: '用户',
          message: '请分析接口延迟',
          startTime: 10000,
          endTime: 10000,
          details: { source: 'user', preview: '请分析接口延迟' },
        },
        { id: 'wait', type: 'model', label: '模型', message: '等待响应', startTime: 10000, endTime: 11000 },
        { id: 'think', type: 'analysis', label: '助手', message: '分析监控数据', startTime: 11000, endTime: 12000 },
        { id: 'reply', type: 'message', label: '助手', message: '给出排查建议', startTime: 12000, endTime: 13000 },
      ]
      window.traceFixture.trace.updateOptions({ durationFormat: 'compact', axis: { compact: true } })
      window.traceFixture.trace.setItems(window.traceFixture.items)
    })

    const timeline = page.getByRole('region', { name: 'Trajectory timeline' })
    const segments = timeline.getByRole('button')
    await expect(segments).toHaveCount(5)
    await expect(page.getByRole('button', { name: /^助手 欢迎提供接口数据/ })).toBeVisible()
    const question = page.getByRole('button', { name: /^用户 请分析接口延迟/ })
    await expect(question).toBeVisible()
    const execution = timeline.getByRole('button', { name: /^(模型: 等待响应|助手: 分析监控数据|助手: 给出排查建议)/ })
    const layout = await execution.evaluateAll((buttons) =>
      buttons.map((button) => {
        const rect = button.getBoundingClientRect()
        const style = getComputedStyle(button)
        return {
          top: rect.top,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          borderLeft: style.borderLeftWidth,
          borderRight: style.borderRightWidth,
        }
      }),
    )
    expect(new Set(layout.map((segment) => segment.top)).size).toBe(1)
    expect(
      Math.max(...layout.map((segment) => segment.width)) - Math.min(...layout.map((segment) => segment.width)),
    ).toBeLessThan(2)
    expect(layout.every((segment) => segment.borderLeft === '1px' && segment.borderRight === '1px')).toBe(true)

    const welcomePoint = timeline.getByRole('button', { name: '助手: 欢迎提供接口数据', exact: true })
    const questionPoint = timeline.getByRole('button', { name: '用户: 请分析接口延迟', exact: true })
    const pointBoxes = await Promise.all([welcomePoint.boundingBox(), questionPoint.boundingBox()])
    expect(pointBoxes[0]!.x + pointBoxes[0]!.width).toBeLessThanOrEqual(pointBoxes[1]!.x)
    expect(pointBoxes[0]!.y).toBe(pointBoxes[1]!.y)
    await expect(welcomePoint).toHaveCSS('border-left-width', '1px')
    await expect(welcomePoint).toHaveCSS('border-right-width', '1px')
    expect((await welcomePoint.boundingBox())!.width).toBeLessThanOrEqual(10)
    await expect(welcomePoint).toHaveCSS('border-top-left-radius', '6px')
    await expect(welcomePoint).toHaveCSS('opacity', '1')
    await expect(welcomePoint).toHaveCSS('box-shadow', 'none')
    await expect(questionPoint).toHaveCSS('border-left-width', '1px')
    await expect(questionPoint).toHaveCSS('border-right-width', '1px')
    const colors = await page.evaluate(() => {
      const point = document.querySelector<HTMLButtonElement>(
        '[data-tr-trajectory-id="question"][data-tr-trajectory-source="timeline"]',
      )!
      const row = document.querySelector<HTMLButtonElement>(
        '[data-tr-trajectory-id="question"][data-tr-trajectory-source="message"] .tr-trajectory__label',
      )!
      return { point: getComputedStyle(point).backgroundColor, label: getComputedStyle(row).backgroundColor }
    })
    expect(colors.point).toBe(colors.label)
    const modelColors = await page.evaluate(() => {
      const segment = document.querySelector<HTMLButtonElement>(
        '[data-tr-trajectory-id="wait"][data-tr-trajectory-source="timeline"]',
      )!
      const label = document.querySelector<HTMLButtonElement>(
        '[data-tr-trajectory-id="wait"][data-tr-trajectory-source="message"] .tr-trajectory__label',
      )!
      return { segment: getComputedStyle(segment).backgroundColor, label: getComputedStyle(label).backgroundColor }
    })
    expect(modelColors.segment).toBe(modelColors.label)
    expect(modelColors.segment).not.toBe(colors.point)
    await expect(timeline.locator('[data-tr-trajectory-id="wait"][data-tr-trajectory-source="timeline"]')).toHaveCSS(
      'border-top-left-radius',
      '6px',
    )
    await welcomePoint.click()
    await expect(page.getByRole('button', { name: /^助手 欢迎提供接口数据/ })).toHaveAttribute('aria-pressed', 'true')
    await questionPoint.click()
    await expect(question).toHaveAttribute('aria-pressed', 'true')
    await expect(questionPoint).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('region', { name: 'Selected trajectory details' })).toContainText('请分析接口延迟')
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedId())).toBe('question')

    await page.evaluate(() =>
      window.traceFixture.trace.setItems([window.traceFixture.items.find((item) => item.id === 'question')!]),
    )
    await expect(segments).toHaveCount(1)
    await expect(question).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('region', { name: 'Selected trajectory details' })).toContainText('请分析接口延迟')
  })

  test('preserves a gradient color for a point marker', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.updateOptions({ axis: { compact: true } })
      window.traceFixture.trace.setItems([
        {
          id: 'gradient-point',
          type: 'analysis',
          label: '助手',
          message: 'gradient point',
          color: 'linear-gradient(90deg, #ddd6fe 0%, #fbcfe8 100%)',
          startTime: 0,
          endTime: 0,
        },
        { id: 'duration', type: 'model', label: '模型', message: 'duration', startTime: 0, endTime: 1000 },
      ])
    })

    const point = page.locator('[data-tr-trajectory-id="gradient-point"][data-tr-trajectory-source="timeline"]')
    await expect(point).toHaveCSS('background-image', /linear-gradient/)
  })

  test('returns actual timestamps when selecting across compacted idle time', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.updateOptions({ axis: { compact: true } })
      window.traceFixture.trace.setItems([
        { id: 'first', type: 'info', message: 'first', startTime: 10000, endTime: 11000 },
        { id: 'second', type: 'info', message: 'second', startTime: 20000, endTime: 21000 },
      ])
    })
    const track = page.locator('.tr-trajectory__track')
    const box = (await track.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 3 })
    await page.mouse.up()
    const range = await page.evaluate(() => window.traceFixture.trace.getSelectedRange())
    expect(range!.startTime).toBeCloseTo(10500, -1)
    expect(range!.endTime).toBeCloseTo(20500, -1)
  })

  test('selects a timeline range and highlights the matching message rows', async ({ page }) => {
    await page.evaluate(() => window.traceFixture.resetEvents())
    const track = page.locator('.tr-trajectory__track')
    const box = await track.boundingBox()
    expect(box).not.toBeNull()
    const bounds = box!
    const y = bounds.y + bounds.height / 2
    await page.mouse.move(bounds.x + bounds.width * 0.1, y)
    await page.mouse.down()
    await page.mouse.move(bounds.x + bounds.width * 0.8, y)
    await page.mouse.up()

    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
    await expect(page.locator('.tr-trajectory__range-mask')).toHaveCount(2)
    await expect(page.locator('.tr-trajectory__range-boundary')).toHaveCount(2)
    await expect(page.locator('.tr-trajectory__item.is-range-selected')).toHaveCount(3)
    await expect(page.locator('.tr-trajectory__item.is-range-dimmed')).toHaveCount(1)
    const rangeSegmentShadow = await page
      .locator('.tr-trajectory__segment.is-range-selected')
      .first()
      .evaluate((element) => getComputedStyle(element).boxShadow)
    expect(rangeSegmentShadow).toBe('none')

    const boundaryCoverage = await page.evaluate(() => {
      const axis = document.querySelector<HTMLElement>('.tr-trajectory__axis')!.getBoundingClientRect()
      const track = document.querySelector<HTMLElement>('.tr-trajectory__track')!.getBoundingClientRect()
      const list = document.querySelector<HTMLElement>('.tr-trajectory__list')!.getBoundingClientRect()
      const boundaries = Array.from(document.querySelectorAll<HTMLElement>('.tr-trajectory__range-boundary')).map(
        (boundary) => boundary.getBoundingClientRect(),
      )
      return { axis, track, list, boundaries }
    })
    expect(
      boundaryCoverage.boundaries.every(
        (boundary) =>
          boundary.top <= boundaryCoverage.track.top &&
          boundary.bottom >= boundaryCoverage.track.bottom &&
          boundary.bottom <= boundaryCoverage.list.top,
      ),
    ).toBe(true)

    await page.locator('.tr-trajectory__segment').nth(1).click()
    await expect(page.locator('.tr-trajectory__range-selection')).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__range-boundary')).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__item.is-range-selected')).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__segment').nth(1)).toHaveAttribute('aria-pressed', 'true')

    const rangeEvent = await page.evaluate(() =>
      window.traceFixture.events.find((event) => event.type === 'rangeSelect'),
    )
    expect(rangeEvent?.type).toBe('rangeSelect')
    if (rangeEvent?.type === 'rangeSelect') {
      expect(rangeEvent.range?.startTime).toBeLessThan(rangeEvent.range?.endTime ?? Number.POSITIVE_INFINITY)
    }

    await page.evaluate(() => window.traceFixture.trace.clearRangeSelection())
    await expect(page.locator('.tr-trajectory__range-selection')).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__item.is-range-selected')).toHaveCount(0)
  })

  test('selects ranges from timeline gaps and keeps dragging after leaving a segment', async ({ page }) => {
    await page.evaluate(() => window.traceFixture.trace.updateOptions({ axis: { compact: false } }))
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        { id: 'first', type: 'info', message: 'first', startTime: 0, endTime: 200 },
        { id: 'second', type: 'success', message: 'second', startTime: 500, endTime: 700 },
        { id: 'third', type: 'analysis', message: 'third', startTime: 900, endTime: 1100 },
      ])
    })

    const track = page.locator('.tr-trajectory__track')
    const bounds = (await track.boundingBox())!
    const first = await page.locator('.tr-trajectory__segment').first().boundingBox()
    expect(first).not.toBeNull()
    const y = bounds.y + bounds.height / 2

    await page.mouse.move(first!.x + first!.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(bounds.x + bounds.width * 0.82, y)
    await page.mouse.up()

    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
    await expect(page.locator('.tr-trajectory__item.is-range-selected')).toHaveCount(3)

    await page.mouse.click(bounds.x + bounds.width * 0.32, y)
    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
    await expect(page.locator('.tr-trajectory__item.is-range-selected')).toHaveCount(2)
  })

  test('keeps range dragging available after selecting a timeline segment', async ({ page }) => {
    await page.locator('.tr-trajectory__segment').first().click()
    await expect(page.locator('.tr-trajectory__details')).toBeVisible()

    const track = page.locator('.tr-trajectory__track')
    const bounds = (await track.boundingBox())!
    const first = await page.locator('.tr-trajectory__segment').first().boundingBox()
    expect(first).not.toBeNull()
    const y = bounds.y + bounds.height / 2

    await page.mouse.move(first!.x + first!.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(bounds.x + bounds.width * 0.8, y)
    await page.mouse.up()

    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
  })

  test('selects a range from the timeline white space below the track', async ({ page }) => {
    const axis = page.locator('.tr-trajectory__axis')
    const track = page.locator('.tr-trajectory__track')
    const axisBounds = (await axis.boundingBox())!
    const trackBounds = (await track.boundingBox())!
    const axisBottom = axisBounds.y + axisBounds.height
    const trackBottom = trackBounds.y + trackBounds.height
    expect(axisBottom).toBeGreaterThan(trackBottom)
    const y = trackBottom + (axisBottom - trackBottom) / 2

    await page.mouse.move(axisBounds.x + axisBounds.width * 0.2, y)
    await page.mouse.down()
    await page.mouse.move(axisBounds.x + axisBounds.width * 0.7, y)
    await page.mouse.up()
    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()

    await page.evaluate(() => window.traceFixture.trace.clearRangeSelection())
    await page.mouse.click(axisBounds.x + axisBounds.width * 0.3, y)
    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
  })

  test('preserves keyboard focus after selecting a timeline segment', async ({ page }) => {
    const firstSegment = page.locator('.tr-trajectory__segment').first()
    await firstSegment.focus()
    await page.keyboard.press('Enter')

    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-tr-trajectory-id')))
      .toBe('prepare')
    await page.keyboard.press('Tab')
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-tr-trajectory-id')))
      .toBe('load')
  })

  test('preserves keyboard focus inside a shadow root after selecting a timeline segment', async ({ page }) => {
    await page.evaluate(() => {
      const shadowHost = document.createElement('div')
      shadowHost.id = 'trace-shadow-focus-test'
      const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
      const container = document.createElement('div')
      container.style.width = '500px'
      shadowRoot.append(container)
      document.body.append(shadowHost)
      window.traceFixture.createTrace({
        container,
        items: [
          { id: 'shadow-first', type: 'info', message: 'first', startTime: 0, endTime: 1 },
          { id: 'shadow-second', type: 'success', message: 'second', startTime: 1, endTime: 2 },
        ],
      })
      const first = container.querySelector<HTMLElement>('.tr-trajectory__segment')!
      first.focus()
    })

    await page.keyboard.press('Enter')
    await expect
      .poll(() =>
        page.evaluate(() =>
          document
            .querySelector('#trace-shadow-focus-test')
            ?.shadowRoot?.activeElement?.getAttribute('data-tr-trajectory-id'),
        ),
      )
      .toBe('shadow-first')

    await page.keyboard.press('Tab')
    await expect
      .poll(() =>
        page.evaluate(() =>
          document
            .querySelector('#trace-shadow-focus-test')
            ?.shadowRoot?.activeElement?.getAttribute('data-tr-trajectory-id'),
        ),
      )
      .toBe('shadow-second')

    await page.evaluate(() => document.querySelector('#trace-shadow-focus-test')?.remove())
  })

  test('supports compact, clock, none, and custom duration formats', async ({ page }) => {
    const duration = page.locator('.tr-trajectory__duration')

    await expect(duration.first()).toHaveText('00:00:00')
    await page.evaluate(() => window.traceFixture.trace.updateOptions({ durationFormat: 'compact' }))
    await expect(duration.first()).toHaveText('420ms')

    await page.evaluate(() => window.traceFixture.trace.updateOptions({ durationFormat: 'none' }))
    await expect(page.locator('.tr-trajectory__duration')).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__list.is-no-duration')).toHaveCount(1)

    const formatterCalls = await page.evaluate(() => {
      let calls = 0
      window.traceFixture.trace.updateOptions({
        durationFormat: 'none',
        formatDuration: () => {
          calls += 1
          return 'should not be rendered'
        },
      })
      return calls
    })
    expect(formatterCalls).toBe(0)

    await page.evaluate(() =>
      window.traceFixture.trace.updateOptions({
        durationFormat: 'compact',
        formatDuration: (durationMs) => `${durationMs} ms`,
      }),
    )
    await expect(duration.first()).toHaveText('420 ms')
  })

  test('renders default colors and non-string values', async ({ page }) => {
    await expect(page.locator('[data-tr-trajectory-id="prepare"] .tr-trajectory__label')).toHaveCSS(
      'background-color',
      'rgb(191, 219, 254)',
    )

    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        {
          id: 'object',
          type: 'info',
          label: 42,
          message: { detail: 'object message' },
          startTime: 0,
          endTime: 1000,
        },
      ])
    })
    await expect(page.locator('.tr-trajectory__label')).toHaveText('42')
    await expect(page.locator('.tr-trajectory__message')).toHaveText('{"detail":"object message"}')

    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        { id: 'unknown', type: 'unknown-type', message: 'unknown', startTime: 0, endTime: 1000 },
      ])
    })
    await expect(page.locator('.tr-trajectory__label')).toHaveCSS('background-color', 'rgb(100, 116, 139)')
  })

  test('preserves built-in text color when a label background is overridden', async ({ page }) => {
    await page.evaluate(() =>
      window.traceFixture.trace.updateOptions({
        labels: { info: { color: '#ffffff' } },
      }),
    )

    await expect(page.locator('[data-tr-trajectory-id="prepare"] .tr-trajectory__label-text')).toHaveCSS(
      'color',
      'rgb(37, 99, 235)',
    )

    await page.evaluate(() =>
      window.traceFixture.trace.updateOptions({
        labels: { info: { color: '#ffffff', textColor: undefined } },
      }),
    )

    await expect(page.locator('[data-tr-trajectory-id="prepare"] .tr-trajectory__label-text')).toHaveCSS(
      'color',
      'rgb(37, 99, 235)',
    )
  })

  test('supports programmatic selection and dynamic item updates', async ({ page }) => {
    const result = await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.select('load')
      const selected = window.traceFixture.trace.getSelectedId()
      window.traceFixture.trace.clearSelection()
      const cleared = window.traceFixture.trace.getSelectedId()
      window.traceFixture.trace.setItems([
        { id: 'next', type: 'success', label: '下一步', message: '更新后的记录', startTime: 0, endTime: 800 },
      ])
      return {
        selected,
        cleared,
        events: window.traceFixture.events.map((event) => event.type),
      }
    })

    expect(result.selected).toBe('load')
    expect(result.cleared).toBe(null)
    expect(result.events).toEqual(['select', 'select', 'update'])
    await expect(page.locator('.tr-trajectory__item')).toHaveCount(1)
    await expect(page.locator('.tr-trajectory__message')).toHaveText('更新后的记录')

    await page.evaluate(() => {
      window.traceFixture.trace.select('next')
      window.traceFixture.trace.setItems([
        { id: 'replacement', type: 'info', message: '替换后的记录', startTime: 100, endTime: 900 },
      ])
    })
    await expect(page.locator('.tr-trajectory__item')).toHaveAttribute('aria-pressed', 'false')
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedId())).toBe(null)
  })

  test('updates axis range and label options', async ({ page }) => {
    const initialWidth = await page
      .locator('.tr-trajectory__segment')
      .first()
      .evaluate((element) => element.style.width)

    const result = await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.updateOptions({
        axis: { startTime: 0, endTime: 20_000, compact: false },
        labels: { info: { text: '信息', color: '#fef3c7', textColor: '#a16207' } },
      })
      const label = document.querySelector<HTMLElement>('[data-tr-trajectory-id="prepare"] .tr-trajectory__label')
      return {
        events: window.traceFixture.events.map((event) => event.type),
        width: document.querySelector<HTMLElement>('.tr-trajectory__segment')?.style.width,
        background: label ? getComputedStyle(label).backgroundColor : '',
      }
    })

    expect(result.events).toEqual(['update'])
    expect(result.width).not.toBe(initialWidth)
    expect(result.background).toBe('rgb(254, 243, 199)')

    await page.evaluate(() => window.traceFixture.trace.updateOptions({ axis: {} }))
    await expect(page.locator('.tr-trajectory__segment')).toHaveCount(4)
  })

  test('renders overlapping timeline items in one clickable timeline', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        { id: 'outer', type: 'info', message: 'outer', startTime: 0, endTime: 100 },
        { id: 'inner', type: 'success', message: 'inner', startTime: 25, endTime: 75 },
      ])
    })

    const segments = page.locator('.tr-trajectory__segment')
    await expect(segments).toHaveCount(2)
    expect(await segments.nth(0).evaluate((element) => element.style.top)).toBe(
      await segments.nth(1).evaluate((element) => element.style.top),
    )

    await page.locator('.tr-trajectory__item').nth(0).click()
    await expect(segments.nth(0)).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.tr-trajectory__item').nth(1).click()
    await expect(segments.nth(1)).toHaveAttribute('aria-pressed', 'true')

    await page.locator('.tr-trajectory__item').nth(0).click()
    const innerBox = await page
      .locator('[data-tr-trajectory-id="inner"][data-tr-trajectory-source="timeline"]')
      .boundingBox()
    await page.mouse.click(innerBox.x + innerBox.width / 2, innerBox.y + innerBox.height / 2)
    await expect(page.locator('[data-tr-trajectory-id="inner"][data-tr-trajectory-source="timeline"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('cycles through every overlapping timeline record in stable order', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        { id: 'overlap-a', type: 'info', message: 'a', startTime: 0, endTime: 100 },
        { id: 'overlap-b', type: 'success', message: 'b', startTime: 0, endTime: 100 },
        { id: 'overlap-c', type: 'warning', message: 'c', startTime: 0, endTime: 100 },
      ])
    })

    const selected: string[] = []
    for (let index = 0; index < 4; index += 1) {
      const box = (await page.locator('.tr-trajectory__segment').first().boundingBox())!
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      selected.push(await page.evaluate(() => window.traceFixture.trace.getSelectedId()))
    }

    expect(selected).toEqual(['overlap-a', 'overlap-b', 'overlap-c', 'overlap-a'])
  })

  test('cycles overlapping timeline records inside an open shadow root', async ({ page }) => {
    await page.evaluate(() => {
      const shadowHost = document.createElement('div')
      shadowHost.id = 'trace-shadow-overlap-test'
      const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
      const style = document.createElement('style')
      style.textContent = Array.from(document.querySelectorAll('style'))
        .map((element) => element.textContent ?? '')
        .join('\n')
      shadowRoot.append(style)
      const container = document.createElement('div')
      container.style.width = '500px'
      container.style.height = '180px'
      shadowRoot.append(container)
      document.body.append(shadowHost)
      window.traceFixture.createTrace({
        container,
        items: [
          { id: 'shadow-overlap-a', type: 'info', message: 'a', startTime: 0, endTime: 100 },
          { id: 'shadow-overlap-b', type: 'success', message: 'b', startTime: 0, endTime: 100 },
        ],
      })
    })

    const selected: string[] = []
    for (let index = 0; index < 2; index += 1) {
      const box = (await page.locator('#trace-shadow-overlap-test').evaluate((host) => {
        const segment = host.shadowRoot!.querySelector<HTMLElement>('.tr-trajectory__segment')!
        const rect = segment.getBoundingClientRect()
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      }))!
      await page.mouse.click(box.x, box.y)
      selected.push(
        await page.locator('#trace-shadow-overlap-test').evaluate((host) => {
          const selected = host.shadowRoot!.querySelector<HTMLElement>('[aria-pressed="true"]')
          return selected?.dataset.trTrajectoryId ?? ''
        }),
      )
    }

    expect(selected).toEqual(['shadow-overlap-a', 'shadow-overlap-b'])
  })

  test('keeps the current UI when range rendering fails', async ({ page }) => {
    await page.evaluate(() => {
      Object.assign(window, { traceRangeFormatFailure: false })
      window.traceFixture.trace.setItems([
        { id: 'range-item', type: 'info', message: 'range', startTime: 0, endTime: 100 },
      ])
      window.traceFixture.trace.updateOptions({
        formatDuration: () => {
          if ((window as typeof window & { traceRangeFormatFailure?: boolean }).traceRangeFormatFailure) {
            throw new Error('range formatter failed')
          }
          return 'ok'
        },
      })
      window.traceFixture.resetEvents()
      ;(window as typeof window & { traceRangeFormatFailure?: boolean }).traceRangeFormatFailure = true
    })

    const track = await page.locator('.tr-trajectory__track').boundingBox()
    await page.mouse.move(track.x + 30, track.y + 4)
    await page.mouse.down()
    await page.mouse.move(track.x + 100, track.y + 4)
    await page.mouse.up()

    await expect(page.locator('.tr-trajectory__item')).toHaveCount(1)
    await expect(page.locator('.tr-trajectory__error')).toHaveCount(0)
    expect(await page.evaluate(() => window.traceFixture.events.map((event) => event.type))).toEqual(['error'])
  })

  test('preserves valid ranges across equivalent updates and clears invalid axes', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        { id: 'range-a', type: 'info', message: 'a', startTime: 0, endTime: 100 },
        { id: 'range-b', type: 'success', message: 'b', startTime: 200, endTime: 300 },
      ])
    })
    const track = (await page.locator('.tr-trajectory__track').boundingBox())!
    await page.mouse.move(track.x + track.width * 0.1, track.y + track.height / 2)
    await page.mouse.down()
    await page.mouse.move(track.x + track.width * 0.8, track.y + track.height / 2)
    await page.mouse.up()
    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()

    const originalRange = await page.evaluate(() => window.traceFixture.trace.getSelectedRange())
    await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.setItems([
        { id: 'range-a', type: 'info', message: 'a updated', startTime: 0, endTime: 100 },
        { id: 'range-b', type: 'success', message: 'b updated', startTime: 200, endTime: 300 },
      ])
    })
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedRange())).toEqual(originalRange)
    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
    expect(await page.evaluate(() => window.traceFixture.events.map((event) => event.type))).toEqual(['update'])

    await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.updateOptions({ durationFormat: 'clock' })
    })
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedRange())).toEqual(originalRange)
    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
    expect(await page.evaluate(() => window.traceFixture.events.map((event) => event.type))).toEqual(['update'])

    await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.updateOptions({ axis: { startTime: 1000, endTime: 1100, compact: false } })
    })
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedRange())).toBeNull()
    await expect(page.locator('.tr-trajectory__range-selection')).toHaveCount(0)
    const invalidAxisEvents = await page.evaluate(() => window.traceFixture.events)
    expect(invalidAxisEvents.map((event) => event.type)).toEqual(['update', 'rangeSelect'])
    expect(invalidAxisEvents[1]).toMatchObject({ type: 'rangeSelect', range: null })
  })

  test('keeps a range when clearing it fails and retries after recovery', async ({ page }) => {
    await page.evaluate(() => {
      Object.assign(window, { traceClearRangeFailure: false })
      window.traceFixture.trace.setItems([
        { id: 'clear-range', type: 'info', message: 'clear', startTime: 0, endTime: 100 },
      ])
      window.traceFixture.trace.updateOptions({
        formatDuration: () => {
          if ((window as typeof window & { traceClearRangeFailure?: boolean }).traceClearRangeFailure) {
            throw new Error('clear range formatter failed')
          }
          return 'ok'
        },
      })
    })
    const track = (await page.locator('.tr-trajectory__track').boundingBox())!
    await page.mouse.move(track.x + track.width * 0.2, track.y + track.height / 2)
    await page.mouse.down()
    await page.mouse.move(track.x + track.width * 0.8, track.y + track.height / 2)
    await page.mouse.up()
    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
    const originalRange = await page.evaluate(() => window.traceFixture.trace.getSelectedRange())

    await page.evaluate(() => {
      ;(window as typeof window & { traceClearRangeFailure?: boolean }).traceClearRangeFailure = true
      window.traceFixture.resetEvents()
      window.traceFixture.trace.clearRangeSelection()
    })
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedRange())).toEqual(originalRange)
    await expect(page.locator('.tr-trajectory__range-selection')).toBeVisible()
    await expect(page.locator('.tr-trajectory__error')).toHaveCount(0)
    expect(await page.evaluate(() => window.traceFixture.events.map((event) => event.type))).toEqual(['error'])

    const events = await page.evaluate(() => {
      ;(window as typeof window & { traceClearRangeFailure?: boolean }).traceClearRangeFailure = false
      window.traceFixture.resetEvents()
      window.traceFixture.trace.clearRangeSelection()
      return window.traceFixture.events.map((event) => event.type)
    })
    expect(events).toEqual(['rangeSelect'])
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedRange())).toBeNull()
    await expect(page.locator('.tr-trajectory__range-selection')).toHaveCount(0)
  })

  test('keeps parallel branches inside the single main timeline', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        { id: 'prepare', type: 'info', message: 'prepare', startTime: 0, endTime: 800 },
        { id: 'request', type: 'analysis', message: 'request', startTime: 800, endTime: 3400 },
        { id: 'tool', type: 'warning', message: 'parallel tool', startTime: 1500, endTime: 2600 },
        { id: 'reply', type: 'success', message: 'reply', startTime: 3400, endTime: 4000 },
      ])
    })

    const tops = await page
      .locator('.tr-trajectory__segment')
      .evaluateAll((segments) => segments.map((segment) => segment.getBoundingClientRect().top))
    expect(tops[0]).toBe(tops[1])
    expect(tops[2]).toBe(tops[0])
    expect(tops[3]).toBe(tops[0])
    await expect(page.locator('.tr-trajectory__track')).toHaveAttribute('style', /height: 18px/)
  })

  test('preserves chronological message order on one timeline', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems(
        Array.from({ length: 100 }, (_, index) => {
          const startTime = (99 - index) * 2
          return {
            id: `item-${99 - index}`,
            type: 'info',
            message: `item-${99 - index}`,
            startTime,
            endTime: startTime + 1,
          }
        }),
      )
    })

    await expect(page.locator('.tr-trajectory__segment')).toHaveCount(100)
    await expect(page.locator('.tr-trajectory__track')).toHaveAttribute('style', /height: 18px/)
    await expect(page.locator('.tr-trajectory__item').first()).toHaveAttribute('data-tr-trajectory-id', 'item-99')
    await expect(page.locator('.tr-trajectory__item').last()).toHaveAttribute('data-tr-trajectory-id', 'item-0')
  })

  test('scrolls a long list inside a fixed-height host before and after selection', async ({ page }) => {
    const initial = await page.evaluate(() => {
      const container = document.createElement('div')
      container.id = 'trace-scroll-test'
      container.style.width = '640px'
      container.style.height = '180px'
      document.body.append(container)
      const instance = window.traceFixture.createTrace({
        container,
        items: Array.from({ length: 24 }, (_, index) => ({
          id: `scroll-${index}`,
          type: 'info',
          message: `scroll item ${index}`,
          startTime: index,
          endTime: index + 1,
        })),
      })
      const list = container.querySelector<HTMLElement>('.tr-trajectory__list')!
      list.scrollTop = list.scrollHeight
      return {
        height: container.getBoundingClientRect().height,
        clientHeight: list.clientHeight,
        scrollHeight: list.scrollHeight,
        scrollTop: list.scrollTop,
        selectedId: instance.getSelectedId(),
      }
    })

    expect(initial.height).toBe(180)
    expect(initial.scrollHeight).toBeGreaterThan(initial.clientHeight)
    expect(initial.scrollTop).toBeGreaterThan(0)
    expect(initial.selectedId).toBeNull()

    await page.locator('[data-tr-trajectory-id="scroll-23"][data-tr-trajectory-source="message"]').click()
    await expect(page.locator('.tr-trajectory__details')).toBeVisible()
    const afterSelection = await page.evaluate(() => {
      const container = document.querySelector<HTMLElement>('#trace-scroll-test')!
      const details = container.querySelector<HTMLElement>('.tr-trajectory__details')!
      const list = document.querySelector<HTMLElement>('#trace-scroll-test .tr-trajectory__list')!
      return {
        clientHeight: list.clientHeight,
        scrollHeight: list.scrollHeight,
        scrollTop: list.scrollTop,
        containerHeight: container.getBoundingClientRect().height,
        detailsBottom: details.getBoundingClientRect().bottom - container.getBoundingClientRect().top,
      }
    })
    expect(afterSelection.scrollHeight).toBeGreaterThan(afterSelection.clientHeight)
    expect(afterSelection.scrollTop).toBeGreaterThan(0)
    expect(afterSelection.detailsBottom).toBeLessThanOrEqual(afterSelection.containerHeight)
  })

  test('keeps coincident zero-duration timeline items selectable from the list', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.updateOptions({ axis: { startTime: 5, endTime: 5, compact: false } })
      window.traceFixture.trace.setItems([
        { id: 'zero-a', type: 'info', message: 'zero-a', startTime: 5, endTime: 5 },
        { id: 'zero-b', type: 'success', message: 'zero-b', startTime: 5, endTime: 5 },
      ])
    })

    const segments = page.locator('.tr-trajectory__segment')
    await expect(segments).toHaveCount(2)
    expect(await segments.nth(0).evaluate((element) => element.style.top)).toBe(
      await segments.nth(1).evaluate((element) => element.style.top),
    )

    await page.locator('.tr-trajectory__item').nth(0).click()
    await expect(segments.nth(0)).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.tr-trajectory__item').nth(1).click()
    await expect(segments.nth(1)).toHaveAttribute('aria-pressed', 'true')

    const point = async () => (await page.locator('.tr-trajectory__segment').first().boundingBox())!
    let currentPoint = await point()
    await page.mouse.click(currentPoint.x + currentPoint.width / 2, currentPoint.y + currentPoint.height / 2)
    await expect(segments.nth(0)).toHaveAttribute('aria-pressed', 'true')
    currentPoint = await point()
    await page.mouse.click(currentPoint.x + currentPoint.width / 2, currentPoint.y + currentPoint.height / 2)
    await expect(segments.nth(1)).toHaveAttribute('aria-pressed', 'true')

    const axis = await page.locator('.tr-trajectory__axis').boundingBox()
    const track = await page.locator('.tr-trajectory__track').boundingBox()
    expect(axis).not.toBeNull()
    expect(track).not.toBeNull()
    await page.mouse.move(axis!.x + axis!.width * 0.2, track!.y + track!.height + 8)
    await page.mouse.down()
    await page.mouse.move(axis!.x + axis!.width * 0.8, track!.y + track!.height + 8)
    await page.mouse.up()
    await expect(page.locator('.tr-trajectory__range-selection')).toHaveCount(0)
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedRange())).toBeNull()
  })

  test('keeps a zero-duration item visible with a record starting at the same time', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        { id: 'point', type: 'info', message: 'point', startTime: 5, endTime: 5 },
        { id: 'range', type: 'success', message: 'range', startTime: 5, endTime: 10 },
      ])
    })

    const segments = page.locator('.tr-trajectory__segment')
    await expect(segments).toHaveCount(2)
    expect(await segments.nth(0).evaluate((element) => element.style.top)).toBe(
      await segments.nth(1).evaluate((element) => element.style.top),
    )

    await page.locator('.tr-trajectory__item').nth(0).click()
    await expect(segments.nth(0)).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.tr-trajectory__item').nth(1).click()
    await expect(segments.nth(1)).toHaveAttribute('aria-pressed', 'true')
  })

  test('renders empty and error states and emits error events', async ({ page }) => {
    await page.evaluate(() => window.traceFixture.trace.setItems([]))
    await expect(page.locator('.tr-trajectory__empty')).toHaveText('暂无轨迹')
    await expect(page.locator('.tr-trajectory__empty')).toHaveCSS('color', 'rgb(89, 89, 89)')

    await page.evaluate(() => window.traceFixture.trace.updateOptions({ messages: { empty: '没有执行记录' } }))
    await expect(page.locator('.tr-trajectory__empty')).toHaveText('没有执行记录')

    const result = await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.setItems([
        { id: 'duplicate', type: 'info', message: 'one', startTime: 0, endTime: 1 },
        { id: 'duplicate', type: 'info', message: 'two', startTime: 1, endTime: 2 },
      ])
      const duplicateEvents = window.traceFixture.events.map((event) => event.type)
      const duplicateMessage = document.querySelector('.tr-trajectory__error')?.textContent ?? ''
      window.traceFixture.resetEvents()
      window.traceFixture.trace.setItems([
        { id: 'invalid-time', type: 'info', message: 'invalid', startTime: 10, endTime: 1 },
      ])
      return {
        duplicateEvents,
        duplicateMessage,
        invalidTimeEvents: window.traceFixture.events.map((event) => event.type),
        invalidTimeMessage: document.querySelector('.tr-trajectory__error')?.textContent ?? '',
      }
    })
    expect(result.duplicateEvents).toEqual(['error'])
    expect(result.invalidTimeEvents).toEqual(['error'])
    expect(result.duplicateMessage).toContain('Duplicate trajectory item id')
    expect(result.invalidTimeMessage).toContain('endTime must be >= startTime')
  })

  test('uses the existing vanilla error color in dark mode', async ({ page }) => {
    await page.evaluate(() => window.traceFixture.configureTheme('dark'))
    await page.evaluate(() =>
      window.traceFixture.trace.setItems([
        { id: 'invalid', type: 'info', message: 'invalid', startTime: 10, endTime: 1 },
      ]),
    )

    await expect(page.locator('.tr-trajectory__error')).toHaveCSS('color', 'rgb(217, 72, 56)')
  })

  test('keeps the previous state when a candidate render fails', async ({ page }) => {
    const result = await page.evaluate(() => {
      window.traceFixture.trace.select('prepare')
      window.traceFixture.trace.updateOptions({
        formatDuration: (_duration, item) => {
          if (item.id === 'bad') throw new Error('duration formatter failed')
          return 'ok'
        },
      })
      window.traceFixture.resetEvents()
      window.traceFixture.trace.setItems([{ id: 'bad', type: 'error', message: 'bad', startTime: 0, endTime: 1 }])
      return {
        selectedId: window.traceFixture.trace.getSelectedId(),
        events: window.traceFixture.events.map((event) => event.type),
      }
    })

    expect(result.selectedId).toBe('prepare')
    expect(result.events).toEqual(['error'])
    await expect(page.locator('.tr-trajectory__error')).toHaveText('duration formatter failed')

    await page.evaluate(() => window.traceFixture.trace.updateOptions({ formatDuration: undefined }))
    await expect(page.locator('[data-tr-trajectory-id="prepare"]').first()).toBeVisible()
    expect(await page.evaluate(() => window.traceFixture.trace.getSelectedId())).toBe('prepare')

    const updateResult = await page.evaluate(() => {
      window.traceFixture.trace.setItems([{ id: 'bad', type: 'error', message: 'bad', startTime: 0, endTime: 1 }])
      window.traceFixture.trace.select('bad')
      window.traceFixture.resetEvents()
      window.traceFixture.trace.updateOptions({
        formatDuration: () => {
          throw new Error('option formatter failed')
        },
      })
      return {
        selectedId: window.traceFixture.trace.getSelectedId(),
        events: window.traceFixture.events.map((event) => event.type),
      }
    })

    expect(updateResult.selectedId).toBe('bad')
    expect(updateResult.events).toEqual(['error'])
    await expect(page.locator('.tr-trajectory__error')).toHaveText('option formatter failed')
    await page.evaluate(() => window.traceFixture.trace.updateOptions({ formatDuration: undefined }))
    await expect(page.locator('[data-tr-trajectory-id="bad"]').first()).toBeVisible()
  })

  test('omits timeline segments outside the explicit axis and supports a one-sided empty axis', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.updateOptions({ axis: { startTime: 10, endTime: 20 } })
      window.traceFixture.trace.setItems([
        { id: 'before', type: 'info', message: 'before', startTime: 0, endTime: 5 },
        { id: 'after', type: 'success', message: 'after', startTime: 30, endTime: 40 },
      ])
    })

    await expect(page.locator('.tr-trajectory__segment')).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__item')).toHaveCount(2)

    await page.evaluate(() => {
      window.traceFixture.trace.setItems([])
      window.traceFixture.trace.updateOptions({ axis: { startTime: 10, endTime: undefined } })
    })
    await expect(page.locator('.tr-trajectory__empty')).toBeVisible()
    await expect(page.locator('.tr-trajectory__error')).toHaveCount(0)
  })

  test('keeps one-sided axis ranges valid when all records are on the opposite side', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.updateOptions({ axis: { startTime: 10, endTime: undefined } })
      window.traceFixture.trace.setItems([{ id: 'before', type: 'info', message: 'before', startTime: 0, endTime: 5 }])
    })

    await expect(page.locator('.tr-trajectory__segment')).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__item')).toHaveCount(1)
    await expect(page.locator('.tr-trajectory__error')).toHaveCount(0)

    await page.evaluate(() => {
      window.traceFixture.trace.updateOptions({ axis: { startTime: undefined, endTime: 10 } })
      window.traceFixture.trace.setItems([{ id: 'after', type: 'info', message: 'after', startTime: 20, endTime: 25 }])
    })
    await expect(page.locator('.tr-trajectory__segment')).toHaveCount(0)
    await expect(page.locator('.tr-trajectory__item')).toHaveCount(1)
    await expect(page.locator('.tr-trajectory__error')).toHaveCount(0)
  })

  test('renders intersecting records as separate point markers on a zero-length axis', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.updateOptions({ axis: { startTime: 5, endTime: 5, compact: false } })
      window.traceFixture.trace.setItems([
        { id: 'crossing', type: 'info', message: 'crossing', startTime: 0, endTime: 10 },
        { id: 'point', type: 'success', message: 'point', startTime: 5, endTime: 5 },
      ])
    })

    const segments = page.locator('.tr-trajectory__segment')
    await expect(segments).toHaveCount(2)
    const leftPositions = await segments.evaluateAll((elements) => elements.map((element) => element.style.left))
    expect(leftPositions[0]).toBe(leftPositions[1])
    await expect(segments.nth(0)).toHaveAttribute('style', /width: 4px/)
    await expect(segments.nth(1)).toHaveAttribute('style', /width: 4px/)
    await expect(segments.nth(0)).toHaveAttribute('style', /transform: translateX\(-50%\)/)
    expect(await segments.nth(0).evaluate((element) => element.style.top)).toBe(
      await segments.nth(1).evaluate((element) => element.style.top),
    )
  })

  test('handles clicks from an iframe-owned document', async ({ page }) => {
    const selectedId = await page.evaluate(() => {
      const iframe = document.createElement('iframe')
      document.body.append(iframe)
      const iframeDocument = iframe.contentDocument!
      const container = iframeDocument.createElement('div')
      iframeDocument.body.append(container)
      const instance = window.traceFixture.createTrace({
        container,
        items: [{ id: 'iframe-item', type: 'info', message: 'iframe', startTime: 0, endTime: 1 }],
      })
      container.querySelector<HTMLElement>('.tr-trajectory__item')!.click()
      const result = instance.getSelectedId()
      instance.destroy()
      iframe.remove()
      return result
    })

    expect(selectedId).toBe('iframe-item')
  })

  test('preserves milliseconds for Date values created by an iframe window', async ({ page }) => {
    const duration = await page.evaluate(() => {
      const iframe = document.createElement('iframe')
      document.body.append(iframe)
      const iframeDocument = iframe.contentDocument!
      const DateConstructor = iframe.contentWindow!.Date
      const container = iframeDocument.createElement('div')
      iframeDocument.body.append(container)
      const instance = window.traceFixture.createTrace({
        container,
        items: [
          {
            id: 'cross-window-date',
            type: 'info',
            message: 'cross-window-date',
            startTime: new DateConstructor('2026-11-26T10:00:00.100Z'),
            endTime: new DateConstructor('2026-11-26T10:00:00.420Z'),
          },
        ],
      })
      const text = container.querySelector('.tr-trajectory__duration')?.textContent ?? ''
      instance.destroy()
      iframe.remove()
      return text
    })

    expect(duration).toBe('320ms')
  })

  test('reflows timeline without reformatting durations when the container resizes', async ({ page }) => {
    const pageErrors: Error[] = []
    page.on('pageerror', (error) => pageErrors.push(error))

    await page.evaluate(() => {
      const container = document.createElement('div')
      container.style.width = '900px'
      document.body.append(container)
      const state = { calls: 0, width: 0, fail: false, container, observer: undefined as ResizeObserver | undefined }
      const instance = window.traceFixture.createTrace({
        container,
        items: [{ id: 'resize', type: 'info', message: 'resize', startTime: 0, endTime: 1 }],
        formatDuration: () => {
          state.calls += 1
          if (state.fail) throw new Error('formatter unavailable')
          return '1ms'
        },
      })
      state.observer = new ResizeObserver(([entry]) => {
        state.width = Math.round(entry.contentRect.width)
      })
      state.observer.observe(container)
      Reflect.set(state, 'instance', instance)
      Reflect.set(window, '__traceResizeTest', state)
    })

    await page.waitForFunction(() => (Reflect.get(window, '__traceResizeTest') as { width: number }).width > 0)
    const initialCalls = await page.evaluate(
      () => (Reflect.get(window, '__traceResizeTest') as { calls: number }).calls,
    )

    await page.evaluate(() => {
      const state = Reflect.get(window, '__traceResizeTest') as { container: HTMLElement; fail: boolean }
      state.fail = true
      state.container.style.width = '390px'
    })
    await page.waitForFunction(() => (Reflect.get(window, '__traceResizeTest') as { width: number }).width === 390)
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))

    expect(pageErrors).toEqual([])
    await expect
      .poll(() => page.evaluate(() => (Reflect.get(window, '__traceResizeTest') as { calls: number }).calls))
      .toBe(initialCalls)
    await page.evaluate(() => {
      const state = Reflect.get(window, '__traceResizeTest') as {
        observer: ResizeObserver
        instance: { destroy(): void }
        container: HTMLElement
      }
      state.observer.disconnect()
      state.instance.destroy()
      state.container.remove()
      Reflect.deleteProperty(window, '__traceResizeTest')
    })
  })

  test('expands the selected message for touch and keyboard users', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        {
          id: 'long',
          type: 'info',
          message: 'This is a long message that should be readable after selection.',
          startTime: 0,
          endTime: 1,
        },
      ])
    })
    const row = page.locator('.tr-trajectory__item')
    await row.click()
    await expect(row.locator('.tr-trajectory__message')).toHaveCSS('white-space', 'normal')
  })

  test('follows the configured vanilla theme and accepts host variable overrides', async ({ page }) => {
    await page.locator('#trace').evaluate((element) => element.style.setProperty('--tr-trajectory-track', 'magenta'))
    await expect(page.locator('.tr-trajectory__track')).toHaveCSS('background-color', 'rgb(255, 0, 255)')

    await page.evaluate(() => window.traceFixture.configureTheme('dark'))
    await expect(page.locator('.tr-trajectory')).toHaveCSS('background-color', 'rgb(38, 38, 38)')
    await expect(page.locator('.tr-trajectory__track')).toHaveCSS('background-color', 'rgb(255, 0, 255)')

    await page.locator('.tr-trajectory__item').first().click()
    await expect(page.locator('.tr-trajectory__item').first()).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.2)')
    await page.locator('.tr-trajectory__item').nth(1).hover()
    await expect(page.locator('.tr-trajectory__item').nth(1)).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.2)')

    await page.locator('#trace').evaluate((element) => element.style.setProperty('--tr-trajectory-bg', '#000000'))
    await expect(page.locator('.tr-trajectory')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  })

  test('keeps a visible keyboard focus indicator on message rows', async ({ page }) => {
    const outline = await page
      .locator('.tr-trajectory__item')
      .first()
      .evaluate((element) => {
        element.focus()
        const style = getComputedStyle(element)
        return { width: style.outlineWidth, style: style.outlineStyle }
      })

    expect(outline).toEqual({ width: '2px', style: 'solid' })
  })

  test('applies valid options when selectedId is unknown', async ({ page }) => {
    const result = await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.updateOptions({
        selectedId: 'missing-id',
        labels: { info: { text: '信息', color: '#fef3c7', textColor: '#a16207' } },
      })
      const label = document.querySelector<HTMLElement>('[data-tr-trajectory-id="prepare"] .tr-trajectory__label')
      return {
        selectedId: window.traceFixture.trace.getSelectedId(),
        events: window.traceFixture.events.map((event) => event.type),
        background: label ? getComputedStyle(label).backgroundColor : '',
      }
    })

    expect(result.selectedId).toBe(null)
    expect(result.events).toEqual(['update'])
    expect(result.background).toBe('rgb(254, 243, 199)')
  })

  test('removes its DOM when destroyed', async ({ page }) => {
    await expect(page.locator('.tr-trajectory')).toHaveCount(1)
    const eventCount = await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.destroy()
      window.traceFixture.trace.select('prepare')
      return window.traceFixture.events.length
    })
    expect(eventCount).toBe(0)
    await expect(page.locator('.tr-trajectory')).toHaveCount(0)
  })

  test('validates invalid UMD options before installing styles', async ({ page }) => {
    const errors = await page.evaluate(() => {
      const messages: string[] = []
      let installedStyleDuringCall = false
      const observer = new MutationObserver((records) => {
        installedStyleDuringCall ||= records.some((record) =>
          Array.from(record.addedNodes).some(
            (node) => node instanceof HTMLStyleElement && node.hasAttribute('data-tr-vanilla-style'),
          ),
        )
      })
      observer.observe(document.head, { childList: true })
      try {
        window.traceFixture.createUMDTrace(null as never)
      } catch (error) {
        messages.push(error instanceof Error ? error.message : String(error))
      }
      try {
        window.traceFixture.createUMDTrace({ container: null as never, items: [] })
      } catch (error) {
        messages.push(error instanceof Error ? error.message : String(error))
      }
      try {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        window.traceFixture.createUMDTrace({ container: svg as never, items: [] })
      } catch (error) {
        messages.push(error instanceof Error ? error.message : String(error))
      }
      try {
        window.traceFixture.createUMDTrace({
          container: document.createElement('div'),
          items: [{ id: 1, type: 'info', message: 'invalid', startTime: 0, endTime: 1 } as never],
        })
      } catch (error) {
        messages.push(error instanceof Error ? error.message : String(error))
      }
      observer.disconnect()
      return { messages, installedStyleDuringCall }
    })

    expect(errors.messages).toEqual([
      'Trajectory options must be an object',
      'Trajectory requires an HTMLElement container',
      'Trajectory requires an HTMLElement container',
      'Trajectory item id must be a non-empty string',
    ])
    expect(errors.installedStyleDuringCall).toBe(false)
  })

  test('validates runtime option values during creation and updates', async ({ page }) => {
    const errors = await page.evaluate(() => {
      const messages: string[] = []
      const container = document.createElement('div')
      const options = { container, items: window.traceFixture.items }
      for (const invalid of [
        { durationFormat: 'invalid' },
        { formatDuration: 'invalid' },
        { onEvent: 'invalid' },
        { axis: { compact: 'invalid' } },
      ]) {
        try {
          window.traceFixture.createUMDTrace({ ...options, ...invalid } as never)
        } catch (error) {
          messages.push(error instanceof Error ? error.message : String(error))
        }
      }

      window.traceFixture.resetEvents()
      window.traceFixture.trace.updateOptions({ durationFormat: 'invalid' } as never)
      messages.push(
        ...window.traceFixture.events.map((event) => (event.type === 'error' ? event.error.message : event.type)),
      )
      return messages
    })

    expect(errors).toEqual([
      'Trajectory durationFormat must be compact, clock, or none',
      'Trajectory formatDuration must be a function',
      'Trajectory onEvent must be a function',
      'Trajectory axis compact must be a boolean',
      'Trajectory durationFormat must be compact, clock, or none',
    ])
  })

  test('reports invalid update options through the error event', async ({ page }) => {
    const result = await page.evaluate(() => {
      window.traceFixture.resetEvents()
      window.traceFixture.trace.updateOptions(null as never)
      return window.traceFixture.events.map((event) => event.type)
    })

    expect(result).toEqual(['error'])
    await expect(page.locator('.tr-trajectory__error')).toHaveText('Trajectory update options must be an object')
  })

  test('keeps a point marker inside the main timeline at a segment endpoint', async ({ page }) => {
    await page.evaluate(() => {
      window.traceFixture.trace.setItems([
        { id: 'point', type: 'info', message: 'point', startTime: 5, endTime: 5 },
        { id: 'range', type: 'success', message: 'range', startTime: 0, endTime: 5 },
      ])
    })

    const segments = page.locator('.tr-trajectory__segment')
    await expect(segments).toHaveCount(2)
    expect(await segments.nth(0).evaluate((element) => element.style.top)).toBe(
      await segments.nth(1).evaluate((element) => element.style.top),
    )

    await page.locator('.tr-trajectory__item').nth(0).click()
    await expect(segments.nth(0)).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.tr-trajectory__item').nth(1).click()
    await expect(segments.nth(1)).toHaveAttribute('aria-pressed', 'true')
  })

  test('keeps short adjacent timeline segments independently clickable in a narrow container', async ({ page }) => {
    const result = await page.evaluate(() => {
      const container = document.createElement('div')
      container.style.width = '390px'
      document.body.append(container)
      const instance = window.traceFixture.createTrace({
        container,
        items: [
          { id: 'first', type: 'info', message: 'first', startTime: 0, endTime: 1 },
          { id: 'second', type: 'info', message: 'second', startTime: 1, endTime: 2 },
          { id: 'rest', type: 'info', message: 'rest', startTime: 2, endTime: 1000 },
        ],
      })
      const hits: Array<{ id: string; hitId: string | null; selectedId: string | null }> = []
      for (const id of ['first', 'second', 'rest']) {
        const segment = container.querySelector<HTMLElement>(`[data-tr-trajectory-id="${id}"]`)
        const rect = segment!.getBoundingClientRect()
        const target = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        ) as HTMLElement | null
        target?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        hits.push({ id, hitId: target?.dataset.trTrajectoryId ?? null, selectedId: instance.getSelectedId() })
      }
      instance.destroy()
      container.remove()
      return hits
    })

    expect(result).toEqual([
      { id: 'first', hitId: 'first', selectedId: 'first' },
      { id: 'second', hitId: 'second', selectedId: 'second' },
      { id: 'rest', hitId: 'rest', selectedId: 'rest' },
    ])
  })

  test('keeps contiguous timeline segments on one timeline with 2px separators', async ({ page }) => {
    const layout = await page.evaluate(() => {
      const container = document.createElement('div')
      container.style.width = '1200px'
      document.body.append(container)
      const instance = window.traceFixture.createTrace({
        container,
        items: [
          { id: 'prepare', type: 'info', message: 'prepare', startTime: 0, endTime: 420 },
          { id: 'load', type: 'success', message: 'load', startTime: 420, endTime: 2150 },
          { id: 'analysis', type: 'analysis', message: 'analysis', startTime: 2150, endTime: 5820 },
          { id: 'custom', type: 'info', message: 'custom', startTime: 5820, endTime: 7300 },
        ],
      })
      const segments = Array.from(container.querySelectorAll<HTMLElement>('.tr-trajectory__segment'))
      const values = segments.map((segment) => segment.style.top)
      const borders = segments.map((segment) => {
        const style = getComputedStyle(segment)
        return { left: style.borderLeftWidth, right: style.borderRightWidth }
      })
      instance.destroy()
      container.remove()
      return { values, borders }
    })

    expect(new Set(layout.values).size).toBe(1)
    expect(layout.borders).toEqual(layout.borders.map(() => ({ left: '1px', right: '1px' })))
  })

  test('lays out many overlapping timeline segments without losing records', async ({ page }) => {
    const count = await page.evaluate(() => {
      const container = document.createElement('div')
      container.style.width = '390px'
      document.body.append(container)
      const instance = window.traceFixture.createTrace({
        container,
        items: Array.from({ length: 2000 }, (_, index) => ({
          id: `overlap-${index}`,
          type: 'info',
          message: 'overlap',
          startTime: 0,
          endTime: 1,
        })),
      })
      const result = container.querySelectorAll('.tr-trajectory__segment').length
      instance.destroy()
      container.remove()
      return result
    })

    expect(count).toBe(2000)
  })
})
