import { expect, test } from '@playwright/test'

test('DragOverlay 文档示例可切换框架并处理文件拖放', async ({ page }) => {
  await page.goto('components/drag-overlay.html')
  const switcher = page.getByRole('group', { name: '示例框架' })
  const iframe = page.locator('iframe[title="DragOverlay 文件拖放"][aria-hidden="false"]')
  const preview = iframe.contentFrame()
  const example = page.locator('.example-preview').filter({ has: iframe })

  for (const [label, source] of [
    ['Vue', 'v-dropzone'],
    ['React', 'useDropzone'],
    ['Angular', '[trDropzone]'],
  ]) {
    await test.step(label, async () => {
      await switcher.getByRole('button', { name: label, exact: true }).click()
      await expect(iframe).toHaveAttribute(
        'src',
        new RegExp('/demos/drag-overlay-basic/\\?framework=' + label.toLowerCase()),
      )
      await example.getByRole('button', { name: '查看代码', exact: true }).click()
      await expect(example.locator('.example-source')).toContainText(source)
      await example.getByRole('button', { name: '收起代码', exact: true }).click()
      const target = preview.getByText('将 .txt 文件拖到此处', { exact: true })
      await expect(target).toBeVisible()
      const dataTransfer = await target.evaluateHandle(() => {
        const data = new DataTransfer()
        data.items.add(new File(['test'], 'example.txt', { type: 'text/plain' }))
        data.items.add(new File(['test'], 'example.png', { type: 'image/png' }))
        return data
      })

      await target.dispatchEvent('dragenter', { dataTransfer })
      const overlay = preview.getByText('松开以接收文件', { exact: true })
      await expect(overlay).toBeVisible()
      await target.dispatchEvent('drop', { dataTransfer })
      await dataTransfer.dispose()

      await expect(overlay).toBeHidden()
      const status = preview.getByRole('status')
      await expect(status).toContainText('已接收 example.txt')
      await expect(status).toContainText('文件类型不匹配 (accept: .txt)')
    })
  }
})
