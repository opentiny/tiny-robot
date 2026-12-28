import { StrictMode } from 'react'
import { cleanup, createEvent, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Attachments, type Attachment, type AttachmentAction } from '../src'

afterEach(cleanup)

describe('Attachments native React adapter', () => {
  it('isolates removal, synchronizes same-array changes and restores external input in StrictMode', () => {
    const items: Attachment[] = [{ id: 'report', url: '/report.pdf', status: 'error', message: 'interrupted' }]
    const calls: string[] = []
    const changed = vi.fn(() => calls.push('change'))
    const view = (disabled = false) => (
      <StrictMode>
        <section aria-label="first">
          <Attachments
            items={items}
            disabled={disabled}
            onRemove={() => calls.push('remove')}
            onItemsChange={changed}
          />
        </section>
        <section aria-label="second">
          <Attachments items={items} />
        </section>
      </StrictMode>
    )
    const { getByRole, rerender } = render(view())
    const first = within(getByRole('region', { name: 'first' }))
    const second = within(getByRole('region', { name: 'second' }))
    fireEvent.click(first.getByRole('button', { name: '移除文件' }))
    expect(first.queryByText('report.pdf')).toBeNull()
    expect(second.getByText('report.pdf')).toBeTruthy()
    expect(calls).toEqual(['remove', 'change'])
    expect(changed).toHaveBeenCalledWith([])
    items[0].status = 'success'
    rerender(view(true))
    expect(first.getByText('report.pdf')).toBeTruthy()
    expect(first.queryByRole('button', { name: '移除文件' })).toBeNull()
    expect(first.queryByText('上传失败')).toBeNull()
    items.splice(0)
    rerender(view())
    expect(first.queryByText('report.pdf')).toBeNull()
    expect(calls).toEqual(['remove', 'change'])
  })

  it('uses latest matchers, icons and callbacks while preserving retry data and action order', () => {
    const items: Attachment[] = [{ id: 'report', url: '/report.pdf', status: 'error', message: 'interrupted' }]
    const oldRetry = vi.fn()
    const retry = vi.fn()
    const calls: string[] = []
    const action: AttachmentAction = { type: 'inspect', label: '检查', handler: () => calls.push('handler') }
    const view = (updated = false) => (
      <StrictMode>
        <Attachments
          items={items}
          variant="card"
          onRetry={updated ? retry : oldRetry}
          fileMatchers={[{ type: 'custom', matcher: () => true, icon: <span>matcher icon</span> }]}
          fileIcons={updated ? { custom: <span>override icon</span> } : undefined}
          actions={[action]}
          onAction={(payload) => {
            expect(payload.action).toBe(action)
            calls.push('action')
          }}
        />
      </StrictMode>
    )
    const { getByText, getByRole, rerender } = render(view())
    expect(getByText('matcher icon')).toBeTruthy()
    rerender(view(true))
    expect(getByText('override icon')).toBeTruthy()
    fireEvent.click(getByRole('button', { name: '重试' }))
    expect(oldRetry).not.toHaveBeenCalled()
    expect(retry).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'report', status: 'error', message: 'interrupted' }),
    )
    expect(getByText('上传失败')).toBeTruthy()
    items[0].status = 'success'
    rerender(view(true))
    fireEvent.click(getByRole('button', { name: '检查' }))
    expect(calls).toEqual(['handler', 'action'])
  })

  it.each([false, true])('honors download cancellation and unmount (inside callback: %s)', (unmountOnDownload) => {
    const rawFile = new File(['content'], 'local.txt')
    const create = vi.fn(() => 'blob:attachment')
    const revoke = vi.fn()
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = create
        static revokeObjectURL = revoke
      },
    )
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42)
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    try {
      const view = (prevent: boolean) => (
        <StrictMode>
          <Attachments
            variant="card"
            items={[
              { id: 'local', rawFile },
              { id: 'image', url: '/image.png' },
            ]}
            onDownload={(event) => {
              if (prevent) event.preventDefault()
              else if (unmountOnDownload) unmount()
            }}
            onPreview={(event) => event.preventDefault()}
          />
        </StrictMode>
      )
      const { getAllByRole, queryByRole, rerender, unmount } = render(view(true))
      fireEvent.click(getAllByRole('button', { name: '预览' })[1])
      expect(queryByRole('dialog')).toBeNull()
      fireEvent.click(getAllByRole('link', { name: '下载' })[0])
      expect(create).not.toHaveBeenCalled()
      rerender(view(false))
      const link = getAllByRole('link', { name: '下载' })[0]
      const event = createEvent.click(link)
      fireEvent(link, event)
      expect(event.defaultPrevented).toBe(true)
      if (unmountOnDownload) {
        expect(create).not.toHaveBeenCalled()
        expect(frame).not.toHaveBeenCalled()
      } else {
        expect(create).toHaveBeenCalledWith(rawFile)
        unmount()
        expect(cancel).toHaveBeenCalledWith(42)
        expect(revoke).toHaveBeenCalledWith('blob:attachment')
      }
      expect(document.querySelector('a[download]')).toBeNull()
    } finally {
      frame.mockRestore()
      cancel.mockRestore()
      vi.unstubAllGlobals()
    }
  })
})
