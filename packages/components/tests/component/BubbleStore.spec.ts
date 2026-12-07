import { expect, test } from '../../../test/component-test'
import BubbleStoreFixture from './BubbleStore.fixture.vue'

test('provides store data and preserves the outer store across nested providers', async ({ mount }) => {
  const component = await mount(BubbleStoreFixture)

  await expect(component.getByTestId('matched-provider').getByTestId('test-content-renderer')).toHaveAttribute(
    'data-store-label',
    'provider-store',
  )
  await expect(component.getByTestId('nested-provider').getByTestId('test-content-renderer')).toHaveAttribute(
    'data-store-label',
    'outer-store',
  )
})
