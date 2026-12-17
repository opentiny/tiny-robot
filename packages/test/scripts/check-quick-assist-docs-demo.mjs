import { chromium, expect } from '@playwright/test'

const url = process.argv[2] || 'http://127.0.0.1:4173/components/quick-assist.html'
const standalone = new URL(url).pathname.endsWith('/docs/demos/quick-assist/vanilla.html')
const screenshotRoot = process.argv[3]
const browser = await chromium.launch({ headless: true })

// Check the rendered foreground against ancestor backgrounds, including translucent warning panels.
async function checkThemeContrast(locator) {
  await locator.first().waitFor({ state: 'attached' })
  await expect
    .poll(() =>
      locator.evaluateAll((elements) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        const context = canvas.getContext('2d')
        const rgba = (value) => {
          context.clearRect(0, 0, 1, 1)
          context.fillStyle = value
          context.fillRect(0, 0, 1, 1)
          return Array.from(context.getImageData(0, 0, 1, 1).data)
        }
        const luminance = (rgb) =>
          rgb.slice(0, 3).reduce((sum, value, index) => {
            const channel = value / 255
            return (
              sum +
              (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4) *
                [0.2126, 0.7152, 0.0722][index]
            )
          }, 0)
        if (!elements.length) return ['No elements matched the contrast check']
        return elements.flatMap((element) => {
          const layers = []
          for (let node = element; node; node = node.parentElement ?? node.ownerDocument.defaultView.frameElement) {
            const style = node.ownerDocument.defaultView.getComputedStyle(node)
            layers.unshift(rgba(style.backgroundColor))
          }
          let background = [255, 255, 255]
          for (const layer of layers)
            background = background.map(
              (channel, index) => (layer[index] * layer[3]) / 255 + channel * (1 - layer[3] / 255),
            )
          const color = rgba(getComputedStyle(element).color)
          const foreground = background.map(
            (channel, index) => (color[index] * color[3]) / 255 + channel * (1 - color[3] / 255),
          )
          const light = luminance(foreground)
          const dark = luminance(background)
          const contrast = (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05)
          return contrast < 4.5 ? [`${element.className || element.tagName}: ${contrast.toFixed(2)}`] : []
        })
      }),
    )
    .toEqual([])
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } })
  const pageErrors = []
  const loadErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('requestfailed', (request) => loadErrors.push(`${request.url()}: ${request.failure()?.errorText}`))
  page.on('response', (response) => {
    if (response.status() >= 400) loadErrors.push(`${response.status()} ${response.url()}`)
  })
  await page.goto(url)
  const demoCard = (file) => page.locator(`.docs-demo[data-demo="quick-assist/${file}"]`)
  const htmlCard = demoCard('vanilla.html')
  const htmlFrame = htmlCard.locator('iframe')
  const openDemo = async (file) => {
    const card = demoCard(file)
    await card.scrollIntoViewIfNeeded()
    return card.frameLocator('iframe')
  }
  const demo = standalone ? page : await openDemo('vanilla.html')
  const paragraph = demo.locator('#guide-content p').first()
  try {
    await expect(paragraph).toBeVisible()
  } catch (error) {
    const frames = await Promise.all(
      page.frames().map(async (frame) => ({
        url: frame.url(),
        body: (
          await frame
            .locator('body')
            .textContent()
            .catch(() => '')
        )?.slice(0, 350),
      })),
    )
    throw new Error(
      `Docs HTML preview did not render: ${JSON.stringify(frames)}; errors=${[...pageErrors, ...loadErrors].join('; ')}`,
      {
        cause: error,
      },
    )
  }
  await paragraph.scrollIntoViewIfNeeded()
  try {
    await demo.locator('html[data-quick-assist-ready="true"]').waitFor({ timeout: 5000 })
  } catch (error) {
    const status = await demo.locator('#event-status').textContent()
    const assets = await page.evaluate(() => window.__tinyRobotVanillaDemoGlobalUrl)
    const frameState = await paragraph.evaluate(() => ({
      baseURI: document.baseURI,
      readyState: document.readyState,
      scripts: [...document.scripts].map((script) => ({ type: script.type, text: script.textContent?.slice(0, 100) })),
      bodyEnd: document.body?.innerHTML.slice(-500),
    }))
    throw new Error(
      `Docs demo did not initialize. status=${status}; assets=${JSON.stringify(assets)}; frame=${JSON.stringify(frameState)}; errors=${pageErrors.join('; ')}`,
      {
        cause: error,
      },
    )
  }
  const globalUrl = standalone
    ? new URL('../../../packages/components/dist/vanilla/vanilla.global.js', url).href
    : await page.evaluate(() => window.__tinyRobotVanillaDemoGlobalUrl)
  await expect
    .poll(() =>
      demo
        .locator('script[src]')
        .evaluateAll(
          (scripts, expected) => scripts.some((script) => script.src === new URL(expected, document.baseURI).href),
          globalUrl,
        ),
    )
    .toBe(true)
  expect(await paragraph.evaluate(() => typeof window.TinyRobotVanilla?.createQuickAssist)).toBe('function')
  await expect(demo.locator('style[data-tr-quick-assist-style]')).toHaveCount(1)
  // Exercise live switching in both directions; the HTML iframe must follow its parent.
  for (const mode of ['dark', 'light', 'dark']) {
    if (standalone) {
      await page.emulateMedia({ colorScheme: mode })
    } else {
      const dark = await page.locator('html').evaluate((element) => element.classList.contains('dark'))
      if (dark !== (mode === 'dark')) await page.getByTitle('Toggle theme', { exact: true }).click()
      await expect(page.locator('html')).toHaveAttribute('data-tr-color-mode', mode)
      const vueDemos = {
        'basic.vue': '.qa-basic-demo, .qa-basic-demo__hint',
        'vue-chat.vue':
          '.qa-demo__page, .qa-demo__page [data-sensitive], .qa-demo__open, .qa-demo__placeholder-title, .qa-demo__placeholder-desc',
        'direction-placement.vue': '.qa-position-demo label, .qa-position-demo select, #qa-position-text',
        'trigger-delay.vue': '.qa-delay-demo button, #qa-delay-text, .qa-delay-demo__status',
        'selection-scope.vue': '.qa-feature-demo__hint, .qa-feature-demo__allowed, [data-qa-ignore]',
        'lifecycle.vue': '.qa-feature-demo button, .qa-feature-demo__status',
        'context.vue': '.qa-feature-demo__hint, .qa-feature-demo__text, [data-sensitive]',
        'recommendations.vue': '.qa-feature-demo__hint, .qa-feature-demo__text',
        'build-prompt.vue': '.qa-feature-demo__hint, .qa-feature-demo__text',
        'remote-recommendations.vue': '.qa-remote-demo, .qa-remote-demo select, .qa-remote-demo__hint',
        'suggestion-validation.vue': '.qa-validation-demo, .qa-validation-demo select, .qa-validation-demo__kept',
      }
      for (const [file, selector] of Object.entries(vueDemos)) {
        const preview = await openDemo(file)
        await expect(preview.locator('html')).toHaveAttribute('data-tr-color-mode', mode)
        await checkThemeContrast(preview.locator(selector))
      }
    }
    await expect(demo.locator('html')).toHaveAttribute('data-theme', mode)
    await expect(demo.locator('html')).toHaveAttribute('data-tr-color-mode', mode)
    await checkThemeContrast(demo.locator('body, article, [data-sensitive], button, .status'))

    // Check the real HTML preview with the docs' copied shared styles present.
    // A dark Vanilla root can still inherit light --tr-* tokens if the iframe's
    // shared theme selector is not synchronized with its custom data-theme.
    if (!standalone) await htmlFrame.scrollIntoViewIfNeeded()
    await paragraph.scrollIntoViewIfNeeded()
    await paragraph.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
    const trigger = demo.locator('.tr-quick-assist__trigger')
    await expect(demo.locator('[data-tr-vanilla]')).toHaveAttribute('data-tr-vanilla-color-mode', mode)
    const outerBorder = mode === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgb(219, 219, 219)'
    await expect(trigger).toHaveCSS('border-color', outerBorder)
    await trigger.hover()
    await expect(trigger).toHaveCSS('color', mode === 'dark' ? 'rgb(179, 179, 179)' : 'rgb(89, 89, 89)')
    await trigger.click()
    const popover = demo.locator('.tr-quick-assist__popover')
    await expect(popover).toHaveCSS('border-color', outerBorder)
    const composer = demo.locator('.tr-quick-assist__composer')
    const suggestion = demo.locator('.tr-quick-assist__suggestion').first()
    const border = mode === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgb(230, 230, 230)'
    await expect(composer).toHaveCSS('border-color', border)
    await expect(suggestion).toHaveCSS('border-color', border)
    if (mode === 'dark') {
      for (const surface of [popover, composer, suggestion, demo.locator('.tr-quick-assist__submit')]) {
        await expect(surface).toHaveCSS('background-color', 'rgb(26, 26, 26)')
      }
    }
    const input = demo.locator('.tr-quick-assist__input')
    const submit = demo.locator('.tr-quick-assist__submit')
    await expect(submit).toBeDisabled()
    await expect(submit.locator('.tr-quick-assist__icon--gray')).toBeVisible()
    await expect(submit.locator('.tr-quick-assist__icon--gray')).toHaveCSS('opacity', mode === 'dark' ? '0.55' : '1')
    await input.fill('核对发送图标')
    await expect(submit).toBeEnabled()
    const enabledIcon = submit.locator(
      mode === 'dark' ? '.tr-quick-assist__icon--gray' : '.tr-quick-assist__icon--black',
    )
    await expect(enabledIcon).toBeVisible()
    await expect(enabledIcon).toHaveCSS('opacity', '1')
    await expect.poll(() => enabledIcon.evaluate((icon) => icon.querySelector('path').getBBox().width > 0)).toBe(true)
    await input.fill('')
    const normal = await suggestion.screenshot({ animations: 'disabled' })
    await suggestion.hover()
    await expect(suggestion).toHaveCSS('background-color', mode === 'dark' ? 'rgb(38, 38, 38)' : 'rgb(245, 245, 245)')
    await expect(suggestion).toHaveCSS('border-color', border)
    const hovered = await suggestion.screenshot({ animations: 'disabled' })
    expect(hovered.equals(normal), 'real HTML preview hover must visibly change its recommendation').toBe(false)
    if (screenshotRoot) {
      await popover.screenshot({
        path: `${screenshotRoot}/html-preview-${mode}.png`,
        animations: 'disabled',
        caret: 'hide',
      })
    }
    await demo.locator('.tr-quick-assist__input').press('Escape')
    await paragraph.evaluate(() => window.getSelection().removeAllRanges())
    if (screenshotRoot && !standalone) {
      const position = await openDemo('direction-placement.vue')
      await position
        .locator('.qa-position-demo')
        .screenshot({ path: `${screenshotRoot}/theme-${mode}.png`, animations: 'disabled' })
    }
  }
  if (!standalone) {
    const frame = await htmlFrame.evaluate((element) => ({
      height: element.clientHeight,
      contentHeight: element.contentDocument?.documentElement.scrollHeight ?? 0,
    }))
    expect(frame.height).toBeGreaterThanOrEqual(540)
    expect(frame.contentHeight).toBeLessThanOrEqual(frame.height)
  }
  await paragraph.evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    document.dispatchEvent(new Event('selectionchange'))
  })

  await expect(demo.locator('.tr-quick-assist__trigger')).toBeVisible()
  await checkThemeContrast(demo.locator('.tr-quick-assist__trigger'))
  if (!standalone) await htmlFrame.scrollIntoViewIfNeeded()
  const frameRect = standalone ? { x: 0, y: 0 } : await htmlFrame.boundingBox()
  const triggerRect = await demo
    .locator('.tr-quick-assist__trigger')
    .evaluate((element) => element.getBoundingClientRect().toJSON())
  await page.mouse.click(frameRect.x + triggerRect.x + triggerRect.width / 2, frameRect.y + triggerRect.y + 15)
  try {
    await expect(demo.locator('.tr-quick-assist__popover textarea')).toBeVisible()
  } catch (error) {
    const state = await demo.locator('#guide-content').evaluate(() => ({
      selected: window.getSelection()?.toString().slice(0, 20),
      trigger: !!document.querySelector('.tr-quick-assist__trigger'),
      status: document.querySelector('#event-status')?.textContent,
    }))
    throw new Error(`Docs demo click did not open the popover: ${JSON.stringify({ frameRect, triggerRect, state })}`, {
      cause: error,
    })
  }
  await expect(demo.locator('#event-status')).not.toContainText('失败')
  // The send button renders fixed-color inline SVG, not its CSS text color.
  // Its rendered geometry and disabled opacity are checked above in each mode.
  await checkThemeContrast(demo.locator('.tr-quick-assist__popover textarea, .tr-quick-assist__suggestion'))
  if (!standalone) {
    for (const [file, selector] of [
      ['basic.vue', '#qa-basic-text'],
      ['trigger-delay.vue', '#qa-delay-text'],
      ['direction-placement.vue', '#qa-position-text'],
      ['recommendations.vue', '#qa-recommendations-text'],
      ['build-prompt.vue', '#qa-build-prompt-text'],
      ['context.vue', '#qa-context-text'],
      ['selection-scope.vue', '#qa-scope-allowed'],
      ['lifecycle.vue', '#qa-lifecycle-text'],
    ]) {
      const frame = await openDemo(file)
      await expect(frame.locator(selector)).toBeVisible()
    }
    const activation = await openDemo('activation.vue')
    const activationDemo = activation.locator('#qa-manual-activation')
    const firstMetric = activationDemo.locator('.qa-activation-demo__metric').first()
    const secondMetric = activationDemo.locator('.qa-activation-demo__metric').nth(1)
    const hoverToggle = activationDemo.getByRole('checkbox', { name: '悬停指标时自动显示入口', exact: true })
    const neutralHeading = activationDemo.locator('h4').first()

    await firstMetric.scrollIntoViewIfNeeded()
    await firstMetric.hover()
    await expect(activation.locator('.tr-quick-assist__trigger')).toHaveCount(0)
    await expect(activation.locator('.tr-quick-assist__popover')).toHaveCount(0)
    await firstMetric.click()
    await expect(activation.locator('.tr-quick-assist__popover textarea')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(activation.locator('.tr-quick-assist__popover')).toHaveCount(0)

    // Opt-in hover shows the trigger without stealing input focus, and can re-open the same metric after Esc or outside close.
    await hoverToggle.check()
    await neutralHeading.hover()
    await firstMetric.hover()
    await expect(activation.locator('.tr-quick-assist__trigger')).toBeVisible()
    await expect(activation.locator('.tr-quick-assist__popover')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(activation.locator('.tr-quick-assist__trigger')).toHaveCount(0)
    await neutralHeading.hover()
    await firstMetric.hover()
    await expect(activation.locator('.tr-quick-assist__trigger')).toBeVisible()

    await neutralHeading.click()
    await expect(activation.locator('.tr-quick-assist__trigger')).toHaveCount(0)
    await firstMetric.hover()
    await expect(activation.locator('.tr-quick-assist__trigger')).toBeVisible()

    await secondMetric.hover()
    await expect(activation.locator('.tr-quick-assist__trigger')).toBeVisible()
    await expect(secondMetric).toHaveAttribute('aria-pressed', 'true')
    await hoverToggle.uncheck()
    await expect(activation.locator('.tr-quick-assist__trigger')).toHaveCount(0)
    const position = await openDemo('direction-placement.vue')
    const positionDemo = position.locator('.qa-position-demo')
    const selectPositionText = async (backward) => {
      await position.locator('#qa-position-text').scrollIntoViewIfNeeded()
      await position.locator('#qa-position-text').evaluate((element, reverse) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        const nodes = []
        for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node)
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        window
          .getSelection()
          .setBaseAndExtent(
            reverse ? last : first,
            reverse ? last.length : 0,
            reverse ? first : last,
            reverse ? 0 : last.length,
          )
        document.dispatchEvent(new Event('selectionchange'))
      }, backward)
    }
    await selectPositionText(false)
    await expect(position.locator('.tr-quick-assist__trigger')).toHaveAttribute('data-placement', 'bottom-end')
    await selectPositionText(true)
    await expect(position.locator('.tr-quick-assist__trigger')).toHaveCount(0)
    await positionDemo.getByRole('checkbox').uncheck()
    await positionDemo.getByRole('combobox').selectOption('top-start')
    await selectPositionText(true)
    await expect(position.locator('.tr-quick-assist__trigger')).toHaveAttribute('data-placement', 'top-start')
    await page.keyboard.press('Escape')
    const delay = await openDemo('trigger-delay.vue')
    const delayText = delay.locator('#qa-delay-text')
    await delayText.scrollIntoViewIfNeeded()
    await delayText.evaluate((element) => {
      const range = document.createRange()
      range.setStart(element.firstChild, 0)
      range.setEnd(element.firstChild, 4)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
    await expect(delay.locator('.tr-quick-assist__trigger')).toHaveCount(0)
    await expect(delay.locator('.tr-quick-assist__trigger')).toBeVisible()
    await delay.getByRole('button', { name: '立即显示' }).click()
    await delayText.evaluate((element) => {
      const range = document.createRange()
      range.setStart(element.firstChild, 0)
      range.setEnd(element.firstChild, 4)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
    await expect(delay.locator('.tr-quick-assist__trigger')).toBeVisible()
    await page.keyboard.press('Escape')
    const recommendation = await openDemo('recommendations.vue')
    const recommendationText = recommendation.locator('#qa-recommendations-text p').first()
    await recommendationText.scrollIntoViewIfNeeded()
    await recommendationText.evaluate((element) => {
      const range = document.createRange()
      range.setStart(element.firstChild, 0)
      range.setEnd(element.firstChild, 4)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
    await expect(recommendation.locator('.tr-quick-assist__trigger')).toBeVisible()
    await recommendation.locator('.tr-quick-assist__trigger').click()
    await expect(recommendation.locator('.tr-quick-assist__popover')).toContainText('解释这个概念')
    await expect(recommendation.locator('.tr-quick-assist__popover')).toContainText('查看注意事项')
    await recommendation.locator('.tr-quick-assist__popover').getByText('查看注意事项').click()
    await expect(recommendation.locator('#qa-recommendations-text').locator('..').locator('pre')).toContainText(
      '查看注意事项',
    )

    const prompt = await openDemo('build-prompt.vue')
    const promptTerm = prompt.locator('#qa-build-prompt-term')
    const promptResult = prompt.locator('.qa-prompt-result')
    for (const question of ['如何选择？', '怎样控制成本？', null]) {
      const viaSuggestion = question === null
      await promptTerm.scrollIntoViewIfNeeded()
      await promptTerm.evaluate((element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const selection = window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        document.dispatchEvent(new Event('selectionchange'))
      })
      await prompt.locator('.tr-quick-assist__trigger').click()
      await prompt.locator('.tr-quick-assist__popover textarea').fill(question ?? '推荐项会使用自己的问题')
      if (viaSuggestion) await prompt.getByRole('button', { name: '解释 计费模式', exact: true }).click()
      else await prompt.locator('.tr-quick-assist__popover textarea').press('Enter')
      const values = promptResult.locator('.qa-prompt-result__value')
      await expect(values).toHaveCount(3)
      await expect(promptResult.locator('dt')).toHaveText([
        'query · 展示的问题',
        'prompt · 最终发送内容',
        'context.text · 选中内容',
      ])
      await expect(values.nth(0)).toHaveText(viaSuggestion ? '解释 计费模式' : question)
      expect(await values.nth(1).textContent()).toBe(
        [
          '产品：云服务器',
          '业务场景：生产环境',
          '参考内容：计费模式',
          `用户问题：${viaSuggestion ? '请解释“计费模式”的含义，并比较常见选项。' : question}`,
        ].join('\n\n'),
      )
      await expect(values.nth(2)).toHaveText('计费模式')
      for (const value of await values.all()) {
        await expect(value).toHaveCSS('white-space', 'pre-wrap')
        await expect(value).toHaveCSS('overflow-y', 'visible')
        await expect(value).toHaveCSS('border-radius', '8px')
        await expect(value).toHaveCSS('font-size', '14px')
      }
      expect(await values.nth(1).evaluate((element) => element.scrollHeight <= element.clientHeight + 1)).toBe(true)
    }

    const context = await openDemo('context.vue')
    const contextText = context.locator('#qa-context-tenant')
    await contextText.scrollIntoViewIfNeeded()
    await contextText.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
    await expect(context.locator('.tr-quick-assist__trigger'), '租户编号划词应显示入口').toBeVisible()
    await context.locator('.tr-quick-assist__trigger').click()
    await context.locator('.tr-quick-assist__popover textarea').fill('tenant-demo-4812')
    await context.locator('.tr-quick-assist__popover textarea').press('Enter')
    await expect(context.locator('#qa-context-text').locator('..').locator('pre')).toContainText('[已脱敏]')
    const submittedContext = JSON.parse(
      await context.locator('#qa-context-text').locator('..').locator('pre').textContent(),
    )
    expect(submittedContext.context.text).toBe('[已脱敏]')
    expect(submittedContext.context.selection.text).toBe('[已脱敏]')
    expect(submittedContext.context.nearbyText).toContain('[已脱敏]')
    expect(submittedContext.context.businessContext.tenantId).toBe('[已脱敏]')
    expect(JSON.stringify(submittedContext)).not.toContain('tenant-demo-4812')
    const sensitiveText = context.locator('#qa-context-text [data-sensitive]')
    await sensitiveText.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
    await expect(context.locator('.tr-quick-assist__trigger')).toHaveCount(0)

    const chat = await openDemo('vue-chat.vue')
    // Exercise the actual adapter with enough messages to overflow the panel.
    const chatDemo = chat.locator('.qa-demo')
    await chatDemo.getByRole('button', { name: '打开 AI 对话', exact: true }).click()
    await checkThemeContrast(
      chatDemo.locator('.qa-demo__assistant, .qa-demo__assistant-head p, .qa-demo__badge, .qa-demo__empty'),
    )
    const chatText = chatDemo.locator('.qa-demo__page p').first()
    for (let index = 0; index < 8; index++) {
      await chatText.scrollIntoViewIfNeeded()
      await chatText.evaluate((element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const selection = window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        document.dispatchEvent(new Event('selectionchange'))
      })
      await chat.locator('.tr-quick-assist__trigger').click()
      await chat.locator('.tr-quick-assist__popover textarea').fill('请解释选中的内容')
      await chat.locator('.tr-quick-assist__popover textarea').press('Enter')
      await expect(chatDemo.locator('.tr-bubble')).toHaveCount((index + 1) * 2)
    }
    const checkChatHeight = async (maxHeight) => {
      const geometry = await chatDemo.evaluate((element) => {
        const panel = element.querySelector('.qa-demo__assistant')
        const messages = element.querySelector('.qa-demo__messages')
        const panelRect = panel.getBoundingClientRect()
        const senderRect = panel.lastElementChild.getBoundingClientRect()
        return {
          height: element.getBoundingClientRect().height,
          panelHeight: panel.clientHeight,
          panelContent: panel.scrollHeight,
          messagesHeight: messages.clientHeight,
          messagesContent: messages.scrollHeight,
          senderHeight: senderRect.height,
          senderBottom: senderRect.bottom,
          panelBottom: panelRect.bottom,
        }
      })
      expect(geometry.height).toBeLessThanOrEqual(maxHeight)
      expect(geometry.panelContent).toBeLessThanOrEqual(geometry.panelHeight + 1)
      expect(geometry.messagesContent).toBeGreaterThan(geometry.messagesHeight)
      expect(geometry.messagesHeight).toBeGreaterThanOrEqual(80)
      expect(geometry.senderHeight).toBeGreaterThan(0)
      expect(geometry.senderBottom).toBeLessThanOrEqual(geometry.panelBottom)
    }
    await checkChatHeight(560)
    if (screenshotRoot) {
      await chatDemo.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await chatDemo.screenshot({ path: `${screenshotRoot}/chat-desktop.png`, animations: 'disabled' })
    }
    await chatDemo.locator('summary').click()
    await checkChatHeight(560)

    const scope = await openDemo('selection-scope.vue')
    const longText = scope.locator('#qa-scope-allowed p').nth(1)
    await longText.scrollIntoViewIfNeeded()
    await longText.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
    await longText.evaluate(() => document.dispatchEvent(new PointerEvent('pointerup')))
    await expect(scope.locator('.tr-quick-assist__trigger')).toBeDisabled()
    await expect(scope.locator('.tr-quick-assist__selection-tooltip')).toBeVisible()
    const lifecycle = await openDemo('lifecycle.vue')
    await lifecycle.getByRole('button', { name: '停用划词' }).click()
    await expect(lifecycle.locator('.qa-feature-demo__status')).toHaveText('划词已停用，当前界面已关闭')
    await lifecycle.getByRole('button', { name: '启用划词' }).click()
    await expect(lifecycle.locator('.qa-feature-demo__status')).toHaveText('划词已启用，可以重新选中文字')
    await lifecycle.getByRole('button', { name: '模拟路由切换' }).click()
    await expect(lifecycle.locator('.qa-feature-demo__status')).toHaveText(
      '已模拟路由切换并关闭当前会话，划词功能仍保持原有启停状态',
    )
    await page.setViewportSize({ width: 390, height: 900 })
    await checkChatHeight(900)
    if (screenshotRoot) {
      await page.setViewportSize({ width: 390, height: 1100 })
      await chatDemo.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await chatDemo.screenshot({ path: `${screenshotRoot}/chat-mobile.png`, animations: 'disabled' })
      await page.setViewportSize({ width: 390, height: 900 })
    }
    await htmlCard.scrollIntoViewIfNeeded()
    const mobileFrame = await htmlFrame.evaluate((element) => ({
      height: element.clientHeight,
      contentHeight: element.contentDocument?.documentElement.scrollHeight ?? 0,
    }))
    expect(mobileFrame.height).toBeGreaterThanOrEqual(900)
    expect(mobileFrame.contentHeight).toBeLessThanOrEqual(mobileFrame.height)
  }
  if (!standalone) {
    await page.setViewportSize({ width: 1280, height: 1000 })
    const themeDemo = await openDemo('theme.html')
    await expect(themeDemo.locator('html')).toHaveAttribute('data-quick-assist-ready', 'true')
    const themeContainer = demoCard('theme.html').locator('.example-preview')
    const checkThemeFrameLayout = async () => {
      await expect
        .poll(() =>
          themeContainer.evaluate((element) => {
            const frame = element.querySelector('iframe').getBoundingClientRect()
            const preview = element.querySelector('.preview-viewport').getBoundingClientRect()
            const description = element.querySelector('.example-description').getBoundingClientRect()
            const container = element.getBoundingClientRect()
            return (
              frame.bottom <= preview.bottom &&
              frame.bottom <= description.top &&
              description.bottom <= container.bottom
            )
          }),
        )
        .toBe(true)
    }
    await checkThemeFrameLayout()
    const parentMode = await page.locator('html').getAttribute('data-tr-color-mode')
    for (const mode of ['dark', 'light']) {
      await themeDemo.locator('#theme-mode').selectOption(mode)
      await expect(themeDemo.locator('html')).toHaveAttribute('data-cf-theme', mode)
      await themeDemo.locator('#theme-term').scrollIntoViewIfNeeded()
      await themeDemo.locator('#theme-term').evaluate((element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const selection = window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        document.dispatchEvent(new Event('selectionchange'))
      })
      await themeDemo.locator('.tr-quick-assist__trigger').click()
      await expect(themeDemo.locator('.tr-quick-assist__popover')).toHaveCSS(
        'background-color',
        mode === 'dark' ? 'rgb(26, 26, 26)' : 'rgb(255, 255, 255)',
      )
      await checkThemeContrast(
        themeDemo.locator('body, #theme-text, #theme-status, .tr-quick-assist__input, .tr-quick-assist__suggestion'),
      )
      if (screenshotRoot) {
        await themeContainer.screenshot({ path: `${screenshotRoot}/theme-demo-${mode}.png`, animations: 'disabled' })
      }
      await themeDemo.locator('.tr-quick-assist__input').fill('主题示例提交')
      await themeDemo.locator('.tr-quick-assist__input').press('Enter')
      await expect(themeDemo.locator('#theme-status')).toHaveText('已提交：主题示例提交')
      await expect(page.locator('html')).toHaveAttribute('data-tr-color-mode', parentMode)
    }
    await themeDemo.locator('#theme-mode').selectOption('auto')
    for (const mode of ['dark', 'light']) {
      await page.emulateMedia({ colorScheme: mode })
      await expect(themeDemo.locator('html')).toHaveAttribute('data-cf-theme', mode)
      await expect(themeDemo.locator('#theme-status')).toContainText('跟随系统')
    }
    await page.setViewportSize({ width: 390, height: 900 })
    await themeDemo.locator('#theme-mode').selectOption('dark')
    expect(await themeDemo.locator('html').evaluate((element) => element.scrollWidth <= window.innerWidth)).toBe(true)
    await checkThemeFrameLayout()
    if (screenshotRoot) {
      await themeContainer.evaluate((element) => {
        window.scrollBy(0, element.getBoundingClientRect().top - 120)
      })
      await themeContainer.screenshot({ path: `${screenshotRoot}/theme-demo-mobile.png`, animations: 'disabled' })
    }
  }
  if (pageErrors.length) throw new Error(`Docs page errors: ${pageErrors.join('; ')}`)
  console.log(`QuickAssist HTML demo: trigger and popover visible ${standalone ? 'standalone' : 'in the docs iframe'}.`)
} finally {
  await browser.close()
}
