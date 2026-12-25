import { describe, expect, it, vi } from 'vitest'
import {
  detectFileType,
  formatFileSize,
  getAttachmentIcon,
  getAttachmentPreview,
  getAttachmentVariant,
  normalizeAttachments,
} from '../src/attachments'
import { createAttachmentDownloader } from '../src/dom'

describe('attachments', () => {
  it('retains local data, explicit fields and stable missing IDs without mutating input', () => {
    const rawFile = new File(['content'], 'notes.txt', { type: 'text/plain' })
    const local = { rawFile, url: '/preview.png', name: 'Custom', size: 0, fileType: 'pdf', marker: 'host' }
    const items = [local, { url: '/notes', id: 'attachment-0' }, {}, { rawFile }]
    const normalized = normalizeAttachments(items)
    expect(normalized).toEqual(normalizeAttachments(items))
    expect(normalized).toHaveLength(3)
    expect(normalized[0]).toMatchObject({ ...local, status: 'success', id: 'attachment-0-' })
    expect(normalized[0].rawFile).toBe(rawFile)
    expect(normalized[2]).toMatchObject({ name: 'notes.txt', size: 7, fileType: 'other' })
    expect(local).not.toHaveProperty('id')
  })

  it('resolves remote names, encoded paths and filename aliases without a global File', () => {
    vi.stubGlobal('File', undefined)
    try {
      const urls = [
        'https://site.test/download?filename=year%2520report.pdf#v1',
        '//site.test/path/photo?fileName=My+Photo.PNG',
        '/folder/%E4%B8%AD.docx?download=true#top',
        'https://site.test/',
        'http://[invalid/plan.pptx?x=1',
        '/report/%ZZ.xlsx',
        '/data/folder',
      ]
      const result = normalizeAttachments(urls.map((url) => ({ url })))
      expect(result.map(({ name, fileType, url }) => [name, fileType, url])).toEqual([
        ['year report.pdf', 'pdf', urls[0]],
        ['My Photo.PNG', 'image', urls[1]],
        ['中.docx', 'word', urls[2]],
        ['site.test', 'other', urls[3]],
        ['plan.pptx', 'ppt', urls[4]],
        ['%ZZ.xlsx', 'excel', urls[5]],
        ['folder', 'folder', urls[6]],
      ])
      expect(normalizeAttachments([{ name: 'override.xlsx', url: '/report.pdf' }])[0].fileType).toBe('excel')
      expect(detectFileType('  ')).toBe('other')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('identifies native MIME types and prefers custom matches on either source', () => {
    const local = new File([], 'report.pdf', { type: 'application/pdf' })
    const matcher = (source: File | string) => (typeof source === 'string' ? source : source.name).endsWith('.pdf')
    expect(
      normalizeAttachments(
        [
          { rawFile: local, url: '/photo.jpg' },
          { url: '/report.pdf', name: 'download.xlsx' },
        ],
        [{ type: 'custom', matcher }],
      ).map(({ fileType }) => fileType),
    ).toEqual(['custom', 'custom'])
    expect(
      [
        'image/png',
        'application/pdf',
        'application/msword',
        'application/vnd.ms-excel',
        'application/vnd.ms-powerpoint',
      ].map((type) => detectFileType(new File([], 'local', { type }))),
    ).toEqual(['image', 'pdf', 'word', 'excel', 'ppt'])
    expect([24, 245760, 3 * 1024 ** 2].map(formatFileSize)).toEqual(['24 B', '240.00 KB', '3.00 MB'])
  })

  it('keeps the matcher object as the receiver for URL and native file candidates', () => {
    const matchers = [
      {
        type: 'custom',
        matcher(source: string | File) {
          const name = typeof source === 'string' ? source : source.name
          return name.endsWith('.' + this.type)
        },
      },
    ]
    const items = [{ url: '/a.custom' }, { rawFile: new File([], 'b.custom') }]
    expect(normalizeAttachments(items, matchers).map(({ fileType }) => fileType)).toEqual(['custom', 'custom'])
  })

  it('selects overriden icons, variants and successful images', () => {
    const defaults = { pdf: 'pdf', other: 'other' }
    const matchers = [{ type: 'pdf', icon: 'matcher', matcher: () => true }]
    expect(getAttachmentIcon('pdf', { pdf: 'override' }, matchers, defaults)).toBe('override')
    expect(getAttachmentIcon('pdf', {}, matchers, defaults)).toBe('matcher')
    expect(getAttachmentIcon('pdf', undefined, undefined, defaults)).toBe('pdf')
    expect(getAttachmentIcon('constructor', undefined, undefined, defaults)).toBe('other')
    const images = normalizeAttachments([
      { url: '/a.png' },
      { url: '/b.png' },
      { url: '/c.png', status: 'error' },
      { url: '/d.png', status: 'uploading' },
    ])
    expect(getAttachmentVariant(images)).toBe('picture')
    expect(getAttachmentVariant(images, 'card')).toBe('card')
    expect(getAttachmentVariant([])).toBe('card')
    expect(getAttachmentVariant([...images, { url: '/report.pdf' }])).toBe('card')
    expect(getAttachmentPreview(images, images[1])).toEqual({ images: images.slice(0, 2), index: 1 })
    expect(getAttachmentPreview(images, images[2])).toBeUndefined()

    const withoutIds = [
      { url: '/first.png', fileType: 'image' as const },
      { url: '/second.png', fileType: 'image' as const },
    ]
    expect(getAttachmentPreview(withoutIds, withoutIds[1])).toEqual({ images: withoutIds, index: 1 })
    expect(getAttachmentPreview(withoutIds, { ...withoutIds[1] })).toBeUndefined()
  })

  it('cancels pending downloads and releases only component URLs', () => {
    const click = vi.fn()
    const remove = vi.fn()
    const link = { click, remove }
    const frames = new Map<number, () => void>()
    const revoke = vi.fn()
    const view = {
      URL: { createObjectURL: vi.fn(() => 'blob:local'), revokeObjectURL: revoke },
      requestAnimationFrame: vi.fn((run: () => void) => {
        frames.set(1, run)
        return 1
      }),
      cancelAnimationFrame: vi.fn((id: number) => frames.delete(id)),
    }
    const doc = { defaultView: view, createElement: () => link, body: { appendChild: vi.fn() } }
    const event = { preventDefault: vi.fn(), defaultPrevented: true, currentTarget: { ownerDocument: doc } }
    const rawFile = new File([], 'local.txt')
    const downloader = createAttachmentDownloader()
    downloader.download(event as unknown as MouseEvent, { rawFile })
    event.defaultPrevented = false
    downloader.download(event as unknown as MouseEvent, { rawFile, url: 'blob:host' })
    expect(view.URL.createObjectURL).not.toHaveBeenCalled()
    downloader.download(event as unknown as MouseEvent, { rawFile })
    expect(link).toMatchObject({ download: 'local.txt', href: 'blob:local' })
    downloader.dispose()
    downloader.dispose()
    expect(frames.size).toBe(0)
    expect(click).not.toHaveBeenCalled()
    expect(remove).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledTimes(2)
    expect(revoke).toHaveBeenLastCalledWith('blob:local')
    downloader.download(event as unknown as MouseEvent, { rawFile, name: 'custom.txt' })
    frames.get(1)!()
    expect(click).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledTimes(3)
    expect(link).toMatchObject({ download: 'custom.txt' })
  })
})
