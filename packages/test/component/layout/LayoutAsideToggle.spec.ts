import { expect, test } from '@playwright/experimental-ct-vue'
import ToggleFixture from './LayoutAsideToggle.fixture.vue'
import { expectAsideToggleKeyboard } from '../../multi-framework/helpers/layout'

test('LF-04 preserves standalone and compound keyboard activation, slot state and disabled behavior', async ({
  mount,
  page,
}) => {
  await mount(ToggleFixture)
  await expectAsideToggleKeyboard(page)
  await expect(page.getByTestId('toggle-right-content')).not.toBeInViewport()
})
