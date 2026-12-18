import { expect, test, type Page } from '@playwright/test'

import { readProjectSnapshot } from '../src/project-link.mjs'
import { fixtureImports, fixtureLink } from './fixture-project'

const entry = 'Counter.vue'
const editor = (page: Page) => page.getByRole('textbox', { name: '源码' })
const preview = (page: Page) => page.getByTitle('Playground 预览').contentFrame()
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true })
const problems = (page: Page) => page.getByRole('region', { name: '预览问题' })

async function enterFilePath(page: Page, path: string) {
  const input = page.getByRole('textbox', { name: '文件路径' })
  await input.fill(path)
  await input.press('Enter')
}

async function addFile(page: Page, path: string) {
  await page.getByRole('button', { name: '添加文件', exact: true }).click()
  await enterFilePath(page, path)
}

const deleteButton = (page: Page, file: string) => page.getByRole('button', { name: '删除 ' + file, exact: true })

async function requestDelete(page: Page, file: string, accept: boolean) {
  const requested = page.waitForEvent('dialog').then(async (dialog) => {
    const details = { type: dialog.type(), message: dialog.message() }
    if (accept) await dialog.accept()
    else await dialog.dismiss()
    return details
  })
  await deleteButton(page, file).click()
  return requested
}

test('Tab 在编辑器内缩进，Escape 后按 Tab 可移出焦点', async ({ page }) => {
  await page.goto(await fixtureLink())
  await tab(page, 'shared/label.ts').click()
  const source = editor(page)
  const line = "export const label = '可编辑内容'"
  await source.fill(line)
  await source.press('Home')
  await source.press('Tab')
  await expect(source).toBeFocused()
  expect(await source.textContent()).toBe('\t' + line)
  await source.press('Shift+Tab')
  expect(await source.textContent()).toBe(line)
  await source.press('Escape')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('separator', { name: '调整源码和预览宽度' })).toBeFocused()
})

test('行内按 Tab 在光标处插入 Tab 字符', async ({ page }) => {
  await page.goto(await fixtureLink())
  await tab(page, 'shared/label.ts').click()
  const source = editor(page)
  await source.fill('export const label = 1')
  await source.press('Home')
  for (let i = 0; i < 7; i++) await source.press('ArrowRight')
  await source.press('Tab')
  await expect(source).toBeFocused()
  expect(await source.textContent()).toBe('export \tconst label = 1')
  await source.press('Tab')
  expect(await source.textContent()).toBe('export \t\tconst label = 1')
})

test('多行选区用 Tab 和 Shift+Tab 整块缩进', async ({ page }) => {
  await page.goto(await fixtureLink())
  await tab(page, 'shared/label.ts').click()
  const source = editor(page)
  await source.fill("export const label = '第一行'\nexport const extra = '第二行'")
  await source.press('ControlOrMeta+a')
  await source.press('Tab')
  const lines = source.locator('.cm-line')
  await expect
    .poll(() => lines.allTextContents())
    .toEqual(["  export const label = '第一行'", "  export const extra = '第二行'"])
  await source.press('Shift+Tab')
  await expect
    .poll(() => lines.allTextContents())
    .toEqual(["export const label = '第一行'", "export const extra = '第二行'"])
})

test('源码和预览标题栏的底边在同一条线上', async ({ page }) => {
  await page.goto(await fixtureLink())
  const sourceHeader = page.locator('.editor-files')
  const previewHeader = page.locator('header').filter({
    has: page.getByRole('heading', { name: '实时预览', exact: true }),
  })
  await expect(sourceHeader).toBeVisible()
  await expect(previewHeader).toBeVisible()

  async function headerBottoms() {
    const [source, preview] = await Promise.all([sourceHeader.boundingBox(), previewHeader.boundingBox()])
    return source!.y + source!.height - preview!.y - preview!.height
  }

  await expect.poll(headerBottoms).toBe(0)
  await page.getByRole('button', { name: '添加文件', exact: true }).click()
  await expect(page.getByRole('textbox', { name: '文件路径' })).toBeFocused()
  await expect.poll(headerBottoms).toBe(0)
})

test('重命名文件后从新的路径继续编辑，刷新后保留内容', async ({ page }) => {
  await page.goto(await fixtureLink())
  await addFile(page, 'note.ts')
  await editor(page).fill("export const note = '保留内容'")

  await tab(page, entry).click()
  const originalTab = tab(page, 'note.ts')
  const add = page.getByRole('button', { name: '添加文件', exact: true })
  const originalFrame = (await originalTab.locator('..').boundingBox())!
  const addPosition = (await add.boundingBox())!.x
  await originalTab.dblclick()
  const input = page.getByRole('textbox', { name: '文件路径' })
  await expect(input).toHaveValue('note.ts')
  const renameForm = input.locator('..')
  await expect(renameForm.getByRole('button')).toHaveCount(0)
  await expect(renameForm).toHaveCSS('border-inline-end-width', '0px')

  async function expectUnchangedTabWidth() {
    const form = await input.evaluate((node) => {
      const { x, width } = node.closest('form')!.getBoundingClientRect()
      return { x, width }
    })
    expect(form.x).toBeCloseTo(originalFrame.x, 1)
    expect(form.width).toBeCloseTo(originalFrame.width, 1)
    expect((await add.boundingBox())!.x).toBeCloseTo(addPosition, 1)
  }

  await expectUnchangedTabWidth()
  await input.fill('notes/draft.ts')
  await expectUnchangedTabWidth()
  await page.getByRole('heading', { name: '实时预览', exact: true }).click()
  await tab(page, 'notes/draft.ts').click()
  await expect(editor(page)).toContainText('保留内容')
  await expect
    .poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files['notes/draft.ts'])
    .toBe("export const note = '保留内容'")
  await page.reload()
  await expect(tab(page, entry)).toHaveAttribute('aria-selected', 'true')
  await tab(page, 'notes/draft.ts').click()
  await expect(editor(page)).toContainText('保留内容')
})

test('删除新增文件后回到入口，并可重新使用该路径', async ({ page }) => {
  await page.goto(await fixtureLink())
  await addFile(page, 'note.ts')
  await editor(page).fill("export const note = '要删除的内容'")
  const cancelled = await requestDelete(page, 'note.ts', false)
  expect(cancelled).toEqual({ type: 'confirm', message: '确定删除「note.ts」吗？' })
  await expect(tab(page, 'note.ts')).toHaveAttribute('aria-selected', 'true')
  await expect(editor(page)).toContainText('要删除的内容')
  await requestDelete(page, 'note.ts', true)
  await expect(tab(page, entry)).toBeFocused()
  await expect(editor(page)).toContainText('template')

  await addFile(page, 'note.ts')
  await expect(tab(page, 'note.ts')).toHaveAttribute('aria-selected', 'true')
  await expect(editor(page)).toBeEmpty()
})

test('组件直接作为入口并显示可编辑源码', async ({ page }) => {
  await page.goto(await fixtureLink())
  await expect(tab(page, entry)).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tablist').getByRole('tab')).toHaveCount(3)
  await expect(tab(page, 'shared/label.ts')).toBeVisible()
  await expect(tab(page, 'import-map.json')).toBeVisible()
  await expect(preview(page).getByRole('textbox', { name: '预览草稿' })).toBeVisible()
})

test('新增输入态可按 Escape 取消，或点击输入框外确认', async ({ page }) => {
  await page.goto(await fixtureLink())
  const add = page.getByRole('button', { name: '添加文件', exact: true })
  const input = page.getByRole('textbox', { name: '文件路径' })
  await add.click()
  const form = input.locator('..')
  await expect(form.getByRole('button')).toHaveCount(0)
  await expect(form).toHaveCSS('border-inline-end-width', '0px')
  await input.fill('cancelled.ts')
  await input.press('Escape')
  await expect(add).toBeFocused()

  await add.click()
  await input.fill('outside.ts')
  await page.getByRole('heading', { name: '实时预览', exact: true }).click()
  await expect(tab(page, 'outside.ts')).toHaveAttribute('aria-selected', 'true')

  await page.getByRole('button', { name: '添加文件', exact: true }).click()
  await page.getByRole('textbox', { name: '文件路径' }).fill('preview.ts')
  await preview(page).getByRole('textbox', { name: '预览草稿' }).click()
  await expect(tab(page, 'preview.ts')).toHaveAttribute('aria-selected', 'true')
})

test('辅助文件的删除按钮常驻，入口和 import map 受保护', async ({ page }) => {
  await page.goto(await fixtureLink())
  await expect(deleteButton(page, 'shared/label.ts')).toBeVisible()
  await page.getByRole('heading', { name: '实时预览', exact: true }).hover()
  await expect(deleteButton(page, 'shared/label.ts')).toHaveCSS('opacity', '1')
  for (const file of [entry, 'import-map.json']) {
    await expect(deleteButton(page, file)).toHaveCount(0)
    await tab(page, file).dblclick()
    await expect(tab(page, file)).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('textbox', { name: '文件路径' })).toHaveCount(0)
  }
})

test('F2 原地重命名，Escape 返回当前文件标签', async ({ page }) => {
  await page.goto(await fixtureLink())
  await addFile(page, 'note.ts')
  const current = tab(page, 'note.ts')
  await current.press('F2')
  const input = page.getByRole('textbox', { name: '文件路径' })
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('note.ts')
  await input.press('Escape')
  await expect(current).toBeFocused()
  await current.press('Tab')
  await expect(deleteButton(page, 'note.ts')).toBeFocused()
})

test('创建并删除未引用的文件后仍可从自动保存的链接恢复项目', async ({ page }) => {
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText('初始示例')).toBeVisible()
  const initialUrl = page.url()
  const initial = await readProjectSnapshot(new URL(initialUrl).hash)
  await addFile(page, 'unused.ts')
  const content = "export const label = '可删除文件'"
  await editor(page).fill(content)
  await expect.poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files['unused.ts']).toBe(content)
  await page.reload()
  await tab(page, 'unused.ts').click()
  await expect(editor(page)).toContainText('可删除文件')
  await requestDelete(page, 'unused.ts', true)
  await expect
    .poll(async () => {
      const snapshot = await readProjectSnapshot(new URL(page.url()).hash)
      return snapshot.files
    })
    .toEqual(initial.files)
  await expect(preview(page).getByText('初始示例')).toBeVisible()
})

test('从常驻 import map 标签查看和编辑当前示例的导入映射', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(await fixtureLink())
  const importMap = tab(page, 'import-map.json')
  await expect(page.getByRole('tablist', { name: '源码文件' }).getByRole('tab').last()).toHaveAccessibleName(
    'import-map.json',
  )
  await importMap.hover()
  const source = page.getByRole('region', { name: '源码', exact: true })
  const [sourceBox, mapBox] = await Promise.all([source.boundingBox(), importMap.boundingBox()])
  expect(mapBox!.x + mapBox!.width).toBe(sourceBox!.x + sourceBox!.width)
  await expect(page.getByText('编辑 Import Map', { exact: true })).toBeVisible()
  await importMap.click()
  await expect(importMap).toHaveAttribute('aria-selected', 'true')
  await expect(editor(page)).toContainText('vendor/vue')

  await page.getByRole('button', { name: '复制分享链接' }).click()
  await expect(page.getByRole('status').getByText('链接已复制')).toBeVisible()
  const official = await page.evaluate(() => navigator.clipboard.readText())
  expect(official).toBe(page.url())
  expect(new URL(official).hash).toMatch(/^#code=v2\./)

  const mapping = 'https://playground-deps.example/label.js'
  await editor(page).fill(fixtureImports('vue', { 'demo-library': mapping }))
  await expect.poll(() => page.url()).not.toBe(official)
  await page.reload()
  await expect(tab(page, entry)).toHaveAttribute('aria-selected', 'true')
  await importMap.click()
  await expect(editor(page)).toContainText(mapping)
})

test('第三方模块加载失败时可以定位并修正映射地址', async ({ page }) => {
  const missing = 'https://playground-deps.example/missing.js'
  const available = 'https://playground-deps.example/label.js'
  await page.route(missing, (route) => route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }))
  await page.route(available, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
      body: "export const label = '模块已加载'",
    }),
  )
  await page.goto(await fixtureLink())
  await tab(page, 'import-map.json').click()
  await editor(page).fill(fixtureImports('vue', { 'demo-library': missing }))
  await tab(page, entry).click()
  await expect(editor(page)).toContainText('初始示例')
  await editor(page).press('ControlOrMeta+a')
  await page.keyboard.insertText(
    "<script setup>import { label } from 'demo-library'</script>\n<template><p>{{ label }}</p></template>",
  )

  const alert = problems(page).getByRole('alert')
  await expect(alert).toContainText('demo-library')
  await expect(alert).toContainText(missing)
  await problems(page)
    .getByRole('button', { name: /import-map\.json:/ })
    .click()
  await expect(editor(page)).toBeFocused()
  await editor(page).fill(fixtureImports('vue', { 'demo-library': available }))
  await expect(preview(page).getByText('模块已加载')).toBeVisible()
  await expect(problems(page)).toBeHidden()
})

test('导入映射无效时显示当前错误，并可以定位映射文件修复', async ({ page }) => {
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText('初始示例')).toBeVisible()
  await tab(page, 'import-map.json').click()
  await expect(editor(page)).toContainText('vendor/vue')
  await editor(page).fill('{"imports":{"demo-package":"http://playground-deps.example/format.js"}}')
  await expect(problems(page).getByRole('alert')).toContainText('HTTPS')
  await expect(page.getByTitle('Playground 预览')).toBeHidden()

  await tab(page, entry).click()
  await problems(page)
    .getByRole('button', { name: /import-map\.json:/ })
    .click()
  await expect(tab(page, 'import-map.json')).toHaveAttribute('aria-selected', 'true')
  await editor(page).fill(fixtureImports('vue'))
  await expect(problems(page)).toBeHidden()
  await expect(preview(page).getByText('初始示例')).toBeVisible()
})

test('沙箱运行错误出现在问题区，修复后重新显示预览', async ({ page }) => {
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText('初始示例')).toBeVisible()
  const source = editor(page)
  const original = await source.innerText()
  await source.press('ControlOrMeta+a')
  await page.keyboard.insertText(
    original.replace("const message = ref('')", "throw new Error('示例运行失败')\nconst message = ref('')"),
  )
  const alert = problems(page).getByRole('alert')
  await expect(alert).toContainText('运行错误')
  await expect(alert).toContainText('示例运行失败')

  await source.press('ControlOrMeta+a')
  await page.keyboard.insertText(original)
  await expect(preview(page).getByText('初始示例')).toBeVisible()
  await expect(problems(page)).toBeHidden()
})

test('预览填满工作区并随窗口在桌面和手机布局间调整', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(await fixtureLink())
  const panel = page.getByRole('region', { name: '实时预览', exact: true })
  const frame = page.getByTitle('Playground 预览')
  const heading = panel.getByRole('heading')
  await expect(frame).toBeVisible()
  await expect(heading).toHaveCSS('font-size', '14px')
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await expect
      .poll(async () => {
        const [container, iframe] = await Promise.all([panel.boundingBox(), frame.boundingBox()])
        return iframe!.width / container!.width
      })
      .toBe(1)
    await expect.poll(async () => (await frame.boundingBox())!.height).toBeGreaterThan(600)
  }
})

test('窄屏通过更多文件打开长文件名，仍可直接删除', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 844 })
  await page.goto(await fixtureLink())
  await page.getByRole('group', { name: '工作区视图' }).getByRole('button', { name: '源码' }).click()
  const file = 'a-very-long-auxiliary-filename.ts'
  await addFile(page, file)
  await addFile(page, 'another-long-auxiliary-filename.ts')
  await page.getByRole('button', { name: '更多文件', exact: true }).click()
  await page.getByRole('button', { name: file, exact: true }).click()
  await expect(tab(page, file)).toHaveAttribute('aria-selected', 'true')
  await expect(deleteButton(page, file)).toBeVisible()
  expect(await page.locator('html').evaluate((html) => html.scrollWidth)).toBe(360)
  await requestDelete(page, file, true)
  await expect(tab(page, entry)).toBeFocused()
})
