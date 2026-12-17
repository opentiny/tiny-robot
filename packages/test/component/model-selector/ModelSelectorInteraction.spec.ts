import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator } from '@playwright/test'
import ModelSelectorInteraction from './ModelSelectorInteraction.fixture.vue'

async function getOptionId(listbox: Locator, name: string) {
  return (await listbox.getByRole('option', { name, exact: true }).getAttribute('id')) ?? ''
}

test('search input moves the highlight with arrow keys, selects with Enter and closes with Escape', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorInteraction, { props: { closeOnSelect: false } })
  await component.getByRole('button', { name: 'Alpha', exact: true }).click()

  const search = page.getByRole('combobox', { name: 'Search models' })
  const listbox = page.getByRole('listbox', { name: 'Choose model' })
  const alphaId = await getOptionId(listbox, 'Alpha')
  const bravoId = await getOptionId(listbox, 'Bravo')
  const charlieId = await getOptionId(listbox, 'Charlie')

  await expect(search).toBeFocused()
  await expect(search).toHaveAttribute('aria-activedescendant', alphaId)

  await search.press('ArrowDown')
  await expect(search).toHaveAttribute('aria-activedescendant', bravoId)
  await search.press('ArrowDown')
  await expect(search).toHaveAttribute('aria-activedescendant', charlieId)
  await search.press('ArrowUp')
  await expect(search).toHaveAttribute('aria-activedescendant', bravoId)

  await search.press('Enter')
  await expect(component.getByRole('button', { name: 'Bravo', exact: true })).toBeVisible()
  await expect(component.getByTestId('events')).toHaveText('["open:true","model:bravo","change:bravo"]')
  await expect(listbox).toBeVisible()
  await expect(search).toBeFocused()

  await search.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(component.getByRole('button', { name: 'Bravo', exact: true })).toBeFocused()
})

test('filtering keeps a visible highlight and prefers the selected option over the first match', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorInteraction, { props: { closeOnSelect: false, defaultValue: 'delta' } })
  await component.getByRole('button', { name: 'Delta', exact: true }).click()

  const search = page.getByRole('combobox', { name: 'Search models' })
  const listbox = page.getByRole('listbox', { name: 'Choose model' })
  const bravoId = await getOptionId(listbox, 'Bravo')
  const deltaId = await getOptionId(listbox, 'Delta')

  await search.fill('bravo')
  await expect(listbox.getByRole('option')).toHaveCount(1)
  await expect(search).toHaveAttribute('aria-activedescendant', bravoId)

  await search.fill('')
  await expect(listbox.getByRole('option')).toHaveCount(5)
  await expect(search).toHaveAttribute('aria-activedescendant', bravoId)

  await search.fill('l')
  await expect(listbox.getByRole('option')).toHaveCount(4)
  await expect(search).toHaveAttribute('aria-activedescendant', deltaId)
})

test('filtering falls back to the first available option when the selected option is hidden', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorInteraction, { props: { closeOnSelect: false } })
  await component.getByRole('button', { name: 'Alpha', exact: true }).click()

  const search = page.getByRole('combobox', { name: 'Search models' })
  const listbox = page.getByRole('listbox', { name: 'Choose model' })
  const charlieId = await getOptionId(listbox, 'Charlie')

  await search.fill('e')
  await expect(listbox.getByRole('option')).toHaveCount(3)
  await expect(search).toHaveAttribute('aria-activedescendant', charlieId)
})

test('selecting a model closes the panel and restores trigger focus when closeOnSelect is enabled', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorInteraction)
  await component.getByRole('button', { name: 'Alpha', exact: true }).click()
  await page.getByRole('option', { name: 'Charlie', exact: true }).click()

  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(component.getByRole('button', { name: 'Charlie', exact: true })).toBeFocused()
  await expect(component.getByTestId('events')).toHaveText(
    '["open:true","model:charlie","change:charlie","open:false"]',
  )
})

test('selecting a model keeps the panel open when closeOnSelect is disabled', async ({ mount, page }) => {
  const component = await mount(ModelSelectorInteraction, { props: { closeOnSelect: false } })
  await component.getByRole('button', { name: 'Alpha', exact: true }).click()
  await page.getByRole('option', { name: 'Charlie', exact: true }).click()

  await expect(page.getByRole('listbox', { name: 'Choose model' })).toBeVisible()
  await expect(component.getByRole('button', { name: 'Charlie', exact: true })).toBeVisible()
  await expect(component.getByTestId('events')).toHaveText('["open:true","model:charlie","change:charlie"]')
})

test('disabling an open selector closes the panel without moving focus and re-enabling allows reopening', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorInteraction)
  const trigger = component.getByRole('button', { name: 'Alpha', exact: true })
  await trigger.click()
  await expect(page.getByRole('listbox', { name: 'Choose model' })).toBeVisible()

  await component.update({ props: { disabled: true } })
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(trigger).toBeDisabled()
  await expect(trigger).not.toBeFocused()
  await expect(component.getByTestId('events')).toHaveText('["open:true","open:false"]')

  await component.update({ props: { disabled: false } })
  await expect(trigger).toBeEnabled()
  await trigger.click()
  await expect(page.getByRole('listbox', { name: 'Choose model' })).toBeVisible()
})

test('defaultFeatureValues seeds uncontrolled feature values and carries valid values across models', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorInteraction, {
    props: { defaultFeatureValues: { search: true, mode: 'high' } },
  })
  const searchSwitch = page.getByRole('switch', { name: '搜索', exact: true })
  const option = (name: string) => page.getByRole('button', { name, exact: true })

  await component.getByRole('button', { name: 'Alpha', exact: true }).click()
  await expect(searchSwitch).toHaveAttribute('aria-checked', 'true')
  await expect(option('高')).toHaveAttribute('aria-pressed', 'true')
  await expect(component.getByTestId('events')).toHaveText('["open:true"]')

  await page.getByRole('option', { name: 'Bravo', exact: true }).click()
  await component.getByRole('button', { name: 'Bravo', exact: true }).click()
  await expect(searchSwitch).toHaveAttribute('aria-checked', 'true')
  await expect(option('高')).toHaveAttribute('aria-pressed', 'true')

  await option('低').click()
  await expect(option('低')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('option', { name: 'Alpha', exact: true }).click()
  await component.getByRole('button', { name: 'Alpha', exact: true }).click()
  await expect(searchSwitch).toHaveAttribute('aria-checked', 'true')
  await expect(option('关闭')).toHaveAttribute('aria-pressed', 'true')
})

test('trigger slot receives the current option, label, open state, feature values and text', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorInteraction, {
    props: { triggerSlot: true, defaultValue: null, defaultFeatureValues: { search: true, mode: 'high' } },
  })
  const trigger = component.getByRole('button', { name: 'Choose model', exact: true })
  const readSlot = async () => JSON.parse(await component.getByTestId('trigger-slot').innerText())

  await expect
    .poll(readSlot)
    .toEqual({ id: null, label: 'Choose model', open: false, featureValues: {}, text: 'Choose model' })

  await trigger.click()
  await expect(page.getByRole('listbox', { name: 'Choose model' })).toBeVisible()
  await expect
    .poll(readSlot)
    .toEqual({ id: null, label: 'Choose model', open: true, featureValues: {}, text: 'Choose model' })

  await page.getByRole('option', { name: 'Alpha', exact: true }).click()
  await expect
    .poll(readSlot)
    .toEqual({ id: 'alpha', label: 'Alpha', open: false, featureValues: { search: true, mode: 'high' }, text: 'Alpha' })
})

test('removing the selected model keeps the value, shows the placeholder and restores the label when it returns', async ({
  mount,
  page,
}) => {
  const component = await mount(ModelSelectorInteraction, { props: { searchable: false } })
  await component.getByTestId('remove-alpha').click()

  const trigger = component.getByRole('button', { name: 'Choose model', exact: true })
  await expect(trigger).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(component.getByTestId('events')).toHaveText('[]')

  await trigger.click()
  const listbox = page.getByRole('listbox', { name: 'Choose model' })
  await expect(listbox.getByRole('option')).toHaveCount(4)
  await expect(listbox.locator('[aria-selected="true"]')).toHaveCount(0)
  await expect(listbox).toBeFocused()
  await listbox.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)

  await component.getByTestId('restore-alpha').click()
  await expect(component.getByRole('button', { name: 'Alpha', exact: true })).toBeVisible()

  await component.getByRole('button', { name: 'Alpha', exact: true }).click()
  await page.getByRole('option', { name: 'Delta', exact: true }).click()
  await expect(component.getByTestId('events')).toHaveText(
    '["open:true","open:false","open:true","model:delta","change:delta","open:false"]',
  )
})
