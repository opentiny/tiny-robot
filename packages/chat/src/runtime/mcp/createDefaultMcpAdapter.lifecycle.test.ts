import { watch } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { createDefaultMcpAdapter } from './createDefaultMcpAdapter'

describe('MCP ownership', () => {
  it.each(['streamableHttp', 'sse'] as const)(
    'closes pending %s discovery and prevents reconnecting after disposal',
    async (type) => {
      const signals: AbortSignal[] = []
      const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(
        (_input, init) =>
          new Promise((_resolve, reject) => {
            const signal = init?.signal
            if (signal) {
              signals.push(signal)
              signal.addEventListener('abort', () => reject(new DOMException('Stopped', 'AbortError')), { once: true })
            }
          }),
      )
      try {
        const owned = createDefaultMcpAdapter([
          { id: 'tools', name: 'Tools', baseUrl: 'https://example.test/mcp', type },
        ])
        const adding = owned.runtime.addServer('tools')
        const rejected = expect(adding).rejects.toThrow()
        await vi.waitFor(() => expect(signals.length).toBeGreaterThan(0))
        const server = owned.runtime.servers.value.find((item) => item.id === 'tools')!
        let reentrant: Promise<void> | undefined
        const stop = watch(
          () => owned.runtime.servers.value.find((item) => item.id === server.id)?.loading,
          () => {
            reentrant ??= owned.dispose()
          },
          { flush: 'sync' },
        )
        const closing = owned.dispose()
        expect(owned.dispose()).toBe(closing)
        await closing
        stop()
        expect(reentrant).toBe(closing)
        await rejected
        expect(signals.every((signal) => signal.aborted)).toBe(true)
        await expect(owned.runtime.addServer('tools')).rejects.toThrow(/disposed/i)
        expect(owned.runtime.tools.value).toEqual({})
      } finally {
        fetch.mockRestore()
      }
    },
  )
})
