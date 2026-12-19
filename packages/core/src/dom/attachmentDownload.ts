import type { Attachment } from '../attachments/types'

export function createAttachmentDownloader() {
  const pending = new Set<() => void>()
  const createdUrls = new Map<string, Window & typeof globalThis>()

  return {
    /**
     * 下载本地文件
     * @param url 文件URL或Blob URL
     * @param fileName 文件名
     */
    download(event: MouseEvent, file: Attachment) {
      if (event.defaultPrevented || !file.rawFile || file.url) return
      const doc = (event.currentTarget as HTMLElement | null)?.ownerDocument ?? globalThis.document
      const view = doc?.defaultView
      if (!view) return
      event.preventDefault()
      const link = doc.createElement('a')

      /**
       * 为原生 File 对象创建临时 Blob URL
       * @param file 原生 File 对象
       * @returns Blob URL
       */
      const url = view.URL.createObjectURL(file.rawFile)
      createdUrls.set(url, view)
      // 处理blob和data协议的URL
      link.href = url
      link.download = file.name || file.rawFile.name

      const cleanup = () => {
        view.cancelAnimationFrame(frame)
        // 移除元素
        link.remove()
        // 清理可能的引用
        view.URL.revokeObjectURL(url)
        pending.delete(cleanup)
      }

      // 添加到文档并触发点击
      doc.body.appendChild(link)
      // 使用requestAnimationFrame确保DOM已更新
      const frame = view.requestAnimationFrame(() => {
        try {
          link.click()
        } finally {
          cleanup()
        }
      })
      pending.add(cleanup)
    },

    // 组件卸载时，自动清理所有创建的 Blob URL
    dispose() {
      pending.forEach((cleanup) => cleanup())
      createdUrls.forEach((view, url) => view.URL.revokeObjectURL(url))
      createdUrls.clear()
    },
  }
}
