import { describe, expect, it, vi } from 'vitest'
import { processFiles, resolveDropzoneOptions, type DropzoneOptions } from '../src/drag-overlay'
import { bindDropzone, observeDragOverlay } from '../src/dom'

const text = new File(['1234'], 'valid.TXT', { type: 'text/plain' })
const image = new File(['1234'], 'image.png', { type: 'image/png' })
const large = new File(['12345'], 'large.txt', { type: 'text/plain' })

function process(files: File[], options: DropzoneOptions = {}) {
  return processFiles(files, resolveDropzoneOptions(options))
}

function drop(target: EventTarget, files?: File[]) {
  const event = new Event('drop', { cancelable: true })
  if (files) Object.assign(event, { dataTransfer: { files } })
  return target.dispatchEvent(event)
}

describe('file rules', () => {
  it('preserves the Vue fallbacks and accepts boundary values and original files', () => {
    expect(resolveDropzoneOptions({ accept: '', maxFiles: 0, maxSize: NaN })).toEqual({
      accept: '*',
      multiple: true,
      maxSize: 10 * 1024 * 1024,
      maxFiles: 3,
      disabled: false,
    })
    const files = [text, image, large]
    expect(process(files).acceptedFiles).toEqual(files)
    const result = process(files, { accept: ' .txt, image/* ', maxSize: 4 })
    expect(result.acceptedFiles[0]).toBe(text)
    expect(result.acceptedFiles[1]).toBe(image)
    expect(process([image], { accept: 'image/png', maxSize: 4 }).rejectionReason).toBeNull()
  })

  it.each([
    { maxFiles: 0, maxSize: 4 },
    { maxFiles: NaN, maxSize: 4 },
    { maxFiles: 3, maxSize: 0 },
    { maxFiles: 3, maxSize: NaN },
  ])('applies default limits in direct processFiles calls with %o', (limits) => {
    const file = new File(['a'], 'ok.txt', { type: 'text/plain' })
    const result = processFiles([file], { accept: '.txt', multiple: true, disabled: false, ...limits })
    expect(result).toEqual({ acceptedFiles: [file], rejectedFiles: [], rejectionReason: null })
    expect(result.acceptedFiles[0]).toBe(file)
  })

  it.each([
    { maxFiles: -1, maxSize: 4, code: 'file-count-exceeded', message: '文件数量不能超过 -1 个' },
    { maxFiles: 3, maxSize: -1, code: 'file-size-exceeded', message: '文件大小不能超过 -9.5367431640625e-7MB' },
  ])('preserves negative limits in direct processFiles calls with %o', ({ maxFiles, maxSize, code, message }) => {
    const result = processFiles([text], { accept: '.txt', multiple: true, disabled: false, maxFiles, maxSize })
    expect(result).toEqual({ acceptedFiles: [], rejectedFiles: [text], rejectionReason: { code, message } })
    expect(result.rejectedFiles[0]).toBe(text)
  })

  it('preserves rejected order, mixed results and size priority', () => {
    expect(process([image, text, large], { accept: '.txt', maxSize: 4 })).toEqual({
      acceptedFiles: [text],
      rejectedFiles: [image, large],
      rejectionReason: { code: 'file-size-exceeded', message: '文件大小不能超过 0.000003814697265625MB' },
    })
    expect(process([image], { accept: '.txt' }).rejectionReason).toEqual({
      code: 'file-type-not-allowed',
      message: '文件类型不匹配 (accept: .txt)',
    })
  })

  it('rejects the entire over-limit batch or only valid files in single-file mode', () => {
    const files = [text, image, text]
    expect(process(files, { maxFiles: 2, multiple: false })).toEqual({
      acceptedFiles: [],
      rejectedFiles: files,
      rejectionReason: { code: 'file-count-exceeded', message: '文件数量不能超过 2 个' },
    })
    expect(process(files, { accept: 'text/plain', multiple: false })).toEqual({
      acceptedFiles: [],
      rejectedFiles: [text, text],
      rejectionReason: { code: 'file-count-exceeded', message: '只允许上传一个文件' },
    })
  })
})

describe('drag DOM', () => {
  it('balances nested events, prevents defaults only when enabled, and preserves callback order', () => {
    const target = new EventTarget() as HTMLElement
    const report = vi.fn()
    const binding = {
      accept: '.txt',
      onDrop: (files: File[]) => report('drop', files),
      onError: (error: { files: File[] }) => report('error', error.files),
      onDraggingChange: report,
    }
    const zone = bindDropzone(target, binding)
    expect(target.dispatchEvent(new Event('dragover', { cancelable: true }))).toBe(false)
    target.dispatchEvent(new Event('dragleave'))
    target.dispatchEvent(new Event('dragenter'))
    target.dispatchEvent(new Event('dragenter'))
    target.dispatchEvent(new Event('dragleave'))
    expect(drop(target, [image, text])).toBe(false)
    expect(drop(target, [])).toBe(false)
    expect(drop(target)).toBe(false)
    expect(report.mock.calls).toEqual([
      [true, target],
      [false, null],
      ['error', [image]],
      ['drop', [text]],
      [false, null],
      [false, null],
    ])
    report.mockClear()
    target.dispatchEvent(new Event('dragenter'))
    target.dispatchEvent(new Event('dragleave'))
    target.dispatchEvent(new Event('dragleave'))
    expect(report.mock.calls).toEqual([
      [true, target],
      [false, null],
    ])
    zone.destroy()
  })

  it.each(['initial binding', 'updated binding'])('preserves prototype callbacks on %s', (phase) => {
    const target = new EventTarget() as HTMLElement
    const report = vi.fn()
    class Binding {
      accept = '.txt'
      onDrop(files: File[]) {
        report('drop', files)
      }
      onError(error: { files: File[] }) {
        report('error', error.files)
      }
      onDraggingChange(dragging: boolean, element: HTMLElement | null) {
        report(dragging, element)
      }
    }
    const binding = new Binding()
    const previous = { onDrop: vi.fn(), onError: vi.fn(), onDraggingChange: vi.fn() }
    const zone = bindDropzone(target, phase === 'initial binding' ? binding : previous)
    if (phase === 'updated binding') zone.update(binding)

    target.dispatchEvent(new Event('dragenter'))
    drop(target, [image, text])
    zone.destroy()

    expect(report.mock.calls).toEqual([
      [true, target],
      [false, null],
      ['error', [image]],
      ['drop', [text]],
    ])
  })

  it.each(['drag end', 'rejection'])('delivers the current drop when the binding is destroyed from %s', (phase) => {
    const target = new EventTarget() as HTMLElement
    const report = vi.fn()
    const zone = bindDropzone(target, {
      accept: '.txt',
      onDrop: (files) => report('drop', files),
      onError: (error) => {
        report('error', error.files)
        if (phase === 'rejection') zone.destroy()
      },
      onDraggingChange: (dragging) => {
        if (!dragging) {
          report('end')
          if (phase === 'drag end') zone.destroy()
        }
      },
    })

    target.dispatchEvent(new Event('dragenter'))
    drop(target, [image, text])

    expect(report.mock.calls).toEqual([['end'], ['error', [image]], ['drop', [text]]])
  })

  it('settles an active target once with the latest binding and isolates a second target', () => {
    const target = new EventTarget() as HTMLElement
    const other = new EventTarget() as HTMLElement
    const first = vi.fn()
    const latest = vi.fn()
    const second = vi.fn()
    const binding = { onDrop: vi.fn(), onError: vi.fn(), onDraggingChange: first }
    const a = bindDropzone(target, binding)
    const b = bindDropzone(other, { ...binding, onDraggingChange: second })
    target.dispatchEvent(new Event('dragenter'))
    other.dispatchEvent(new Event('dragenter'))
    a.update({ ...binding, disabled: true, onDraggingChange: latest })
    a.update({ ...binding, disabled: true, onDraggingChange: latest })
    expect(drop(target, [text])).toBe(true)
    expect(target.dispatchEvent(new Event('dragover', { cancelable: true }))).toBe(true)
    target.dispatchEvent(new Event('dragenter'))
    target.dispatchEvent(new Event('dragleave'))
    expect(first.mock.calls).toEqual([[true, target]])
    expect(latest.mock.calls).toEqual([[false, null]])
    expect(second.mock.calls).toEqual([[true, other]])
    a.update({ ...binding, onDraggingChange: latest })
    target.dispatchEvent(new Event('dragenter'))
    a.destroy()
    a.destroy()
    a.update(binding)
    target.dispatchEvent(new Event('dragenter'))
    expect(drop(target, [text])).toBe(true)
    expect(latest.mock.calls).toEqual([
      [false, null],
      [true, target],
      [false, null],
    ])
    b.destroy()
    expect(second.mock.calls).toEqual([
      [true, other],
      [false, null],
    ])
  })

  it('stops measurement and ignores pending observer callbacks after release', () => {
    const callbacks: Array<() => void> = []
    class Observer {
      observe = vi.fn()
      disconnect = vi.fn()
      constructor(callback: () => void) {
        callbacks.push(callback)
      }
    }
    vi.stubGlobal('ResizeObserver', Observer)
    vi.stubGlobal('MutationObserver', Observer)
    try {
      const view = new EventTarget()
      const doc = Object.assign(new EventTarget(), { defaultView: view })
      const root = new EventTarget()
      const target = {
        ownerDocument: doc,
        getRootNode: () => root,
        getBoundingClientRect: vi.fn().mockReturnValue({ top: -30, left: 9, width: 200, height: 70 }),
      } as unknown as HTMLElement
      const report = vi.fn()
      const release = observeDragOverlay(target, report)
      expect(report).toHaveBeenLastCalledWith({
        position: 'fixed',
        top: '-30px',
        left: '9px',
        width: '200px',
        height: '70px',
      })
      root.dispatchEvent(new Event('scroll'))
      view.dispatchEvent(new Event('resize'))
      callbacks.forEach((notify) => notify())
      expect(report).toHaveBeenCalledTimes(5)
      release()
      release()
      root.dispatchEvent(new Event('scroll'))
      view.dispatchEvent(new Event('resize'))
      callbacks.forEach((notify) => notify())
      expect(report).toHaveBeenCalledTimes(5)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('remeasures when any target attribute changes', () => {
    const mutationCallbacks: Array<() => void> = []
    const observe = vi.fn()
    class MutationObserverOnly {
      observe = observe
      disconnect = vi.fn()

      constructor(callback: () => void) {
        mutationCallbacks.push(callback)
      }
    }
    vi.stubGlobal('ResizeObserver', undefined)
    vi.stubGlobal('MutationObserver', MutationObserverOnly)
    try {
      const target = {
        ownerDocument: Object.assign(new EventTarget(), { defaultView: new EventTarget() }),
        getRootNode: () => new EventTarget(),
        getBoundingClientRect: vi.fn().mockReturnValue({ top: 1, left: 2, width: 3, height: 4 }),
      } as unknown as HTMLElement
      const report = vi.fn()
      const release = observeDragOverlay(target, report)
      expect(observe).toHaveBeenCalledWith(target, { attributes: true })
      expect(report).toHaveBeenCalledTimes(1)
      vi.mocked(target.getBoundingClientRect).mockReturnValue({ top: 1, left: 72, width: 3, height: 4 } as DOMRect)
      mutationCallbacks[0]()
      expect(report).toHaveBeenLastCalledWith({
        position: 'fixed',
        top: '1px',
        left: '72px',
        width: '3px',
        height: '4px',
      })
      release()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
