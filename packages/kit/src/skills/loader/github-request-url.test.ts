import { describe, expect, it } from 'vitest'
import { loadSkillWithDetails } from '@opentiny/tiny-robot-kit/core'

describe('GitHub initial contents request', () => {
  it.each([
    ['skills/weather', 'skills/weather'],
    ['skills/a#b', 'skills/a%23b'],
    ['skills/a?b', 'skills/a%3Fb'],
    ['/skills\\my skill/', 'skills/my%20skill'],
    ['skills/天气', 'skills/%E5%A4%A9%E6%B0%94'],
  ])('preserves %s in the pathname', async (path, pathname) => {
    const nativeFetch = globalThis.fetch
    let job: ReturnType<typeof loadSkillWithDetails>
    let requestUrl: URL | undefined
    let requestSignal: AbortSignal | null | undefined
    let nativeRequest: Promise<Response> | undefined
    let fetchCalls = 0

    globalThis.fetch = (...args) => {
      fetchCalls += 1
      requestUrl = new URL(String(args[0]))
      requestSignal = args[1]?.signal
      // Observe the real request without downloading a Skill or creating a response.
      job.cancel()
      if (!requestSignal?.aborted) {
        throw new Error('Expected the SDK signal to be aborted before native fetch')
      }
      nativeRequest = nativeFetch(...args)
      return nativeRequest
    }

    try {
      job = loadSkillWithDetails({ source: 'github', repo: 'opentiny/tiny-robot', ref: 'develop', path })
      const [result] = await Promise.allSettled([job])
      const [nativeResult] = await Promise.allSettled([nativeRequest])

      expect(fetchCalls).toBe(1)
      expect(requestSignal?.aborted).toBe(true)
      expect(result.status).toBe('rejected')
      expect(nativeResult.status).toBe('rejected')
      if (result.status === 'rejected' && nativeResult.status === 'rejected') {
        expect(result.reason).toBe(requestSignal?.reason)
        expect(nativeResult.reason).toBe(requestSignal?.reason)
      }
      expect(requestSignal?.reason).toMatchObject({ name: 'SkillLoadCancelledError' })

      // Assert after the SDK and the saved native fetch have both settled.
      expect(requestUrl?.origin).toBe('https://api.github.com')
      expect(requestUrl?.pathname).toBe(`/repos/opentiny/tiny-robot/contents/${pathname}`)
      expect(requestUrl?.hash).toBe('')
      expect(requestUrl && [...requestUrl.searchParams]).toEqual([['ref', 'develop']])
    } finally {
      globalThis.fetch = nativeFetch
    }
  })
})
