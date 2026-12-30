import { expect, test } from '@playwright/experimental-ct-vue'
import CompositeRendererDemo from '../../../../docs/demos/bubble/custom-composite-renderer.vue'
import PublicRenderers from './PublicRenderers.fixture.vue'
import RendererFixture from './BubbleRenderers.fixture.vue'

test('stops loading on image error and recovers when the URL changes', async ({ page, mount }) => {
  let failImage!: () => void
  const pending = new Promise<void>((resolve) => {
    failImage = resolve
  })
  await page.route('**/missing-chart.svg', async (route) => {
    await pending
    await route.fulfill({ status: 404, body: '' })
  })
  await page.route('**/sales.svg', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="250" height="175"/>',
    }),
  )
  const host = await mount(RendererFixture, { props: { scene: 'image' } })
  const image = host.getByRole('img', { name: 'Sales chart' })
  await expect(image).toHaveJSProperty('complete', false)
  await expect(image).not.toHaveCSS('animation-name', 'none')
  failImage()
  await expect(image).toHaveJSProperty('complete', true)
  await expect(image).toHaveJSProperty('naturalWidth', 0)
  await expect(image).toHaveCSS('animation-name', 'none')
  await host.getByRole('button', { name: 'Replace chart' }).click()
  await expect(image).toHaveJSProperty('naturalWidth', 250)
  await expect(image).toHaveCSS('animation-name', 'none')
})

test('routes late and edited results by call id without leaking them to other lists or the transcript', async ({
  mount,
}) => {
  const host = await mount(RendererFixture, { props: { scene: 'tools' } })
  const list = host.getByTestId('first-list')
  const tools = list.locator('[data-type="tool-call"]')
  const north = tools.filter({ hasText: 'north' })
  const south = tools.filter({ hasText: 'south' })
  const other = host.getByTestId('other-list').locator('[data-type="tool-call"]').filter({ hasText: 'north' })
  await expect(south.getByText(/sunny/)).toBeVisible()
  await expect(other.getByText(/snow/)).toBeVisible()
  await expect(north).not.toContainText(/snow|sunny/)
  await host.getByRole('button', { name: 'Receive north' }).click()
  await expect(north.getByText(/rain/)).toBeVisible()
  await host.getByRole('button', { name: 'Update south' }).click()
  await expect(south.getByText(/clouds/)).toBeVisible()
  await expect(north.getByText(/rain/)).toBeVisible()
  await expect(other.getByText(/snow/)).toBeVisible()
  await expect(list.locator('[data-type="text"]')).toHaveText(['Summary'])
  await expect(list).not.toContainText(/fog|wind|sunny/)
  await expect(list.getByText('Compare forecasts')).toBeVisible()
})

test('emits both state contracts for reasoning and synchronizes subsequent external changes', async ({ mount }) => {
  const host = await mount(RendererFixture, { props: { scene: 'reasoning' } })
  const detail = host.getByText('Analysis details')
  await expect(detail).toBeVisible()
  await host.getByText('已思考').click()
  await expect(detail).toBeHidden()
  const indexes = { contentIndex: 0, messageIndex: 0 }
  const payload = { key: 'open', value: false }
  expect(JSON.parse(await host.getByTestId('event').innerText())).toEqual({ name: 'state:update', payload, ...indexes })
  expect(JSON.parse(await host.getByTestId('change').innerText())).toEqual({ ...payload, ...indexes })
  const toggle = host.getByRole('button', { name: 'Toggle external state' })
  await toggle.click()
  await toggle.click()
  await expect(detail).toBeVisible()
  await expect(host.getByText('Answer')).toBeVisible()
})

test('renders updated Markdown with the configured HTML support and sanitizes its output', async ({ mount }) => {
  const host = await mount(RendererFixture, { props: { scene: 'markdown' } })
  await expect(host.locator('strong')).toHaveText('Draft')
  await host.getByRole('button', { name: 'Update markdown' }).click()
  await expect(host.getByRole('heading', { name: 'Final' })).toBeVisible()
  await expect(host.locator('em')).toHaveText('Approved')
  await expect(host.locator('iframe')).toHaveCount(0)
})

test('composes the public box, loading and content renderers at distinct content indexes', async ({ mount }) => {
  const host = await mount(PublicRenderers)
  const loading = host.locator('[data-box-type="box"] [data-type="loading"]')
  await expect(loading).toBeVisible()
  await host.getByRole('button', { name: 'Show itinerary' }).click()
  const itinerary = host.locator('[data-box-type="box"]').filter({ hasText: 'Compare routes' })
  await expect(itinerary.locator('[data-type="reasoning"]')).toContainText('Compare routes')
  await expect(itinerary.locator('[data-type="text"]')).toHaveText(['By train'])
  await expect(itinerary.getByRole('img', { name: 'Rail map' })).toHaveJSProperty('naturalWidth', 20)
  await expect(itinerary.getByRole('heading', { name: 'Which station?' })).toBeVisible()
  await expect(itinerary.getByRole('textbox')).toBeEditable()
})

test('shares an earlier result across public ToolRole, Tools and an externally controlled Tool', async ({ mount }) => {
  const host = await mount(PublicRenderers)
  await expect(host.getByTestId('early-result')).toHaveText('')
  await host.getByRole('button', { name: 'Show itinerary' }).click()
  const routes = host.getByTestId('all-routes')
  await expect(routes.locator('[data-type="text"]')).toHaveText(['Available routes'])
  await expect(routes.locator('[data-type="tool-call"]')).toHaveText([/flights/, /trains/])
  const train = routes.locator('[data-type="tool-call"]').filter({ hasText: 'trains' })
  await expect(train.getByText(/2 hours/)).toBeVisible()
  const selected = host.getByTestId('selected-route')
  await expect(selected.locator('[data-type="tool-call"]')).toHaveText([/trains/])
  const result = selected.getByText(/2 hours/)
  await expect(result).toBeVisible()
  const toggle = host.getByRole('button', { name: 'Toggle selected details' })
  await toggle.click()
  await expect(result).toBeHidden()
  await expect(train.getByText(/2 hours/)).toBeVisible()
  await toggle.click()
  await expect(result).toBeVisible()
})

for (const withTools of [false, true]) {
  test(`keeps later context when overriding the first item after ${withTools ? 'Reasoning and Tools' : 'Reasoning'}`, async ({
    mount,
  }) => {
    const toolId = withTools ? 'routes' : 'none'
    const host = await mount(RendererFixture, { props: { scene: 'multipart', withTools } })
    const reasoning = host.locator('[data-type="reasoning"]')
    const later = host.locator('[data-part="with-context"]')
    await expect(reasoning).toContainText('Compare routes')
    await expect(host.getByText('Take the train')).toHaveAttribute('data-context', 'answer')
    await expect(host.getByText('Take the train')).toHaveAttribute('data-tool', 'none')
    await expect(host.locator('[data-type="tool-call"]')).toHaveCount(withTools ? 1 : 0)
    await expect(later).toHaveAttribute('data-tool', toolId)
    await expect(later).toHaveText('Change at Central')
    await expect(later).toHaveAttribute('data-context', 'Compare routes')

    await host.update({ props: { scene: 'multipart', withTools, overrideFirst: true } })
    await expect(host.locator('[data-part="custom-first"]')).toHaveText('Take the train')
    await expect(reasoning).toHaveCount(0)
    await expect(host.getByText('Take the train')).toHaveAttribute('data-tool', toolId)
    await expect(host.locator('[data-type="tool-call"]')).toHaveCount(0)
    await expect(later).toHaveAttribute('data-tool', toolId)
    await expect(later).toHaveText('Change at Central')
    await expect(later).toHaveAttribute('data-context', 'Compare routes')
  })
}

test('recursively renders the remaining answer with its own provider attributes', async ({ mount }) => {
  const host = await mount(CompositeRendererDemo)
  const reasoning = host.locator('[data-renderer="custom-recursive-reasoning"]')
  await expect(reasoning).toHaveAttribute('data-demo-kind', 'reasoning')
  await expect(reasoning).toContainText('先按十进制理解 1 + 1 = 2')
  const answer = host.locator('[data-type="text"]')
  await expect(answer).toHaveText('最终答案：1 + 1 在二进制中等于 10。')
  await expect(answer).toHaveAttribute('data-demo-kind', 'content')
  await expect(answer).toHaveAttribute('data-content-index', '0')
})
