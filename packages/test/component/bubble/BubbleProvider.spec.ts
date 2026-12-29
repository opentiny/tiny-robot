import { expect, test } from '@playwright/experimental-ct-vue'
import ConditionalProvider from './ConditionalProvider.fixture.vue'
import DynamicProvider from './DynamicProvider.fixture.vue'
import BubbleProviderFixture from './BubbleProvider.fixture.vue'
import ReactiveBox from './ReactiveBox.fixture.vue'

test.describe('BubbleProvider', () => {
  test('useBubbleBoxRenderer rejects an empty split box synchronously during setup', async ({ mount }) => {
    const component = await mount(ReactiveBox, { props: { initiallyEmpty: true } })
    await expect(component.getByRole('alert')).toContainText('messages array length must be 1')
  })

  test('useBubbleBoxRenderer keeps matching a split box as its message group changes', async ({ mount }) => {
    const component = await mount(ReactiveBox)
    const image = component.locator('[data-box-type="image"]')
    await expect(image).toHaveCount(1)
    await component.getByRole('button', { name: 'Append' }).click()
    await expect(component.getByTestId('test-box-renderer')).toHaveCount(1)
    await component.getByRole('button', { name: 'Clear' }).click()
    await expect(component.getByTestId('fallback-box-renderer')).toHaveCount(1)
    await component.getByRole('button', { name: 'Restore' }).click()
    await expect(image).toHaveCount(1)
  })

  test('uses the lowest-priority matching content and box renderers', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)
    const provider = component.getByTestId('matched-provider')

    await expect(provider.getByTestId('test-content-renderer')).toContainText('Provider content')
    await expect(provider.getByTestId('secondary-content-renderer')).toHaveCount(0)
    await expect(provider.getByTestId('test-box-renderer')).toBeVisible()
  })

  test('passes the first content item and index to box callbacks in single mode', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)
    const box = component.getByTestId('single-provider').getByTestId('test-box-renderer')

    await expect(box).toHaveAttribute('data-provider-content-type', 'custom')
    await expect(box).toHaveAttribute('data-provider-content-index', '0')
    await expect(box).toHaveAttribute('data-match-content-type', 'custom')
    await expect(box).toHaveAttribute('data-match-content-index', '0')
  })

  test('merges provider and match attributes onto renderer roots', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)
    const provider = component.getByTestId('matched-provider')

    await expect(provider.getByTestId('test-box-renderer')).toHaveAttribute('data-provider-box-index', '0')
    await expect(provider.getByTestId('test-box-renderer')).toHaveAttribute('data-match-attribute', 'box-priority')
    await expect(provider.getByTestId('test-content-renderer')).toHaveAttribute('data-provider-content-index', '0')
    await expect(provider.getByTestId('test-content-renderer')).toHaveAttribute(
      'data-match-attribute',
      'content-priority',
    )
  })

  test('provides store data and preserves the outer store across nested providers', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)

    await expect(component.getByTestId('nested-provider').locator('[data-type="tool-call"]')).toHaveText([
      /已调用\s*query/,
      /已调用\s*query/,
    ])
  })

  test('uses provider fallbacks while preserving Bubble-level fallback precedence', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)
    const provider = component.getByTestId('provider-fallbacks')

    await expect(provider.getByTestId('fallback-box-renderer')).toHaveCount(2)
    await expect(provider.getByTestId('secondary-content-renderer')).toHaveCount(1)
    await expect(provider.getByTestId('prop-fallback-bubble').getByTestId('fallback-content-renderer')).toBeVisible()
  })

  test('renders contentResolver output in custom content renderers', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)

    await expect(component.getByTestId('resolved-provider').getByTestId('test-content-renderer')).toContainText(
      'Resolved provider content',
    )
  })

  test('uses an explicit custom error renderer and passes the complete message only once', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)
    const bubble = component.getByTestId('provider-error-bubble')
    const renderer = bubble.getByTestId('test-error-renderer')

    await expect(renderer).toHaveCount(1)
    await expect(renderer).toHaveAttribute('data-message-id', 'provider-error')
    await expect(renderer).toHaveAttribute('data-message-role', 'assistant')
    await expect(renderer).toHaveAttribute('data-content-index', 'absent')
    await expect(renderer).toHaveText('Provider partial|Provider failure')
    await expect(bubble.getByRole('alert')).toHaveCount(0)
  })

  test('keeps error rendering disabled in an unconfigured nested provider', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)
    const bubble = component.getByTestId('nested-unconfigured-error-bubble')

    await expect(bubble.getByRole('alert')).toHaveCount(0)
  })

  test('renders one custom error after every split content box without a content index', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)
    const bubble = component.getByTestId('provider-split-error-bubble')
    const flow = bubble.locator('[data-box-type="box"], [data-testid="test-error-renderer"]')

    await expect(flow).toHaveText([
      'Segment one',
      'Segment two',
      /Segment one[\s\S]*Segment two[\s\S]*Split provider failure/,
    ])
    await expect(bubble.getByTestId('test-error-renderer')).toHaveCount(1)
    await expect(bubble.getByTestId('test-error-renderer')).toHaveAttribute('data-content-index', 'absent')
  })

  test('maps renderer state and custom events to Bubble payload indexes', async ({ mount }) => {
    const component = await mount(BubbleProviderFixture)
    const provider = component.getByTestId('matched-provider')

    await provider.getByRole('button', { name: 'Update bubble state' }).click()
    await expect(provider.getByTestId('state-output')).toHaveText(
      JSON.stringify({ key: 'expanded', value: true, contentIndex: 0, messageIndex: 0 }),
    )

    await provider.getByRole('button', { name: 'Retry bubble' }).click()
    await expect(provider.getByTestId('event-output')).toHaveText(
      JSON.stringify({ name: 'retry', payload: { source: 'renderer' }, contentIndex: 0, messageIndex: 0 }),
    )
  })
})

test('updates nested box, content, attributes and error renderers without changing the sibling', async ({ mount }) => {
  const host = await mount(DynamicProvider)
  const target = host.getByTestId('target')
  const sibling = host.getByTestId('sibling')
  const original = target.getByTestId('test-box-renderer').getByTestId('test-content-renderer')
  await expect(original).toHaveAttribute('data-owner', 'match')
  await expect(original).toHaveAttribute('data-version', 'old')
  await expect(target.getByTestId('test-error-renderer')).toContainText('Failed')
  await host.getByRole('button', { name: 'Replace renderers' }).click()
  const updated = target.getByTestId('fallback-box-renderer').getByTestId('secondary-content-renderer')
  await expect(updated).toHaveAttribute('data-version', 'new')
  await expect(updated).toHaveAttribute('data-owner', 'match')
  await expect(target.getByRole('alert')).toContainText('Failed')
  await expect(sibling).toHaveText('Secondary renderer')
  await host.getByRole('button', { name: 'Toggle provider' }).click()
  await expect(target).toHaveText('Secondary renderer')
  await expect(target.getByRole('alert')).toHaveCount(0)
  await expect(sibling).toHaveText('Secondary renderer')
})

test('resolves local, provider and built-in fallbacks as overrides are removed', async ({ mount }) => {
  const host = await mount(DynamicProvider)
  const target = host.getByTestId('target')
  await host.getByRole('button', { name: 'Clear matches' }).click()
  await expect(target.getByTestId('test-box-renderer').getByTestId('fallback-content-renderer')).toBeVisible()
  await host.getByRole('button', { name: 'Clear local fallback' }).click()
  await expect(target.getByTestId('fallback-box-renderer').getByTestId('secondary-content-renderer')).toBeVisible()
  await host.getByRole('button', { name: 'Clear provider fallback' }).click()
  await expect(target.locator('[data-box-type="box"] [data-type="text"]')).toHaveText('Details')
})

test('continues to provider and built-in fallbacks when JavaScript bindings return false', async ({ mount }) => {
  const host = await mount(ConditionalProvider)
  const bubble = host.getByTestId('conditional')
  await expect(bubble.getByTestId('fallback-box-renderer').getByTestId('fallback-content-renderer')).toBeVisible()
  await host.getByRole('button', { name: 'Toggle local' }).click()
  await expect(bubble.getByTestId('test-box-renderer').getByTestId('test-content-renderer')).toContainText('Details')
  await host.getByRole('button', { name: 'Toggle local' }).click()
  await host.getByRole('button', { name: 'Disable provider fallback' }).click()
  await expect(bubble.locator('[data-box-type="box"] [data-type="text"]')).toHaveText('Details')
})

test('reads current plain state when enabling error rendering in single and split modes', async ({ mount }) => {
  const host = await mount(ConditionalProvider)
  await host.getByRole('button', { name: 'Show error' }).click()
  for (const mode of ['single', 'split']) {
    await expect(host.getByTestId(mode).getByRole('alert')).toHaveText(['Timeout'])
  }
})
