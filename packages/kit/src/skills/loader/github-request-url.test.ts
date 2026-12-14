import { describe, expect, it } from 'vitest'
import { loadSkillWithDetails } from '../../core'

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

describe('GitHub recursive contents request', () => {
  it('preserves reserved characters in a subdirectory and its resource path', async () => {
    const nativeFetch = globalThis.fetch
    const requests: URL[] = []
    const rootPathname = '/repos/opentiny/tiny-robot/contents/skills/weather'
    const directoryPathname = `${rootPathname}/ref%23%3F`
    const skillUrl = 'https://raw.githubusercontent.com/opentiny/tiny-robot/develop/skills/weather/SKILL.md'
    const resourceUrl =
      'https://raw.githubusercontent.com/opentiny/tiny-robot/develop/skills/weather/ref%23%3F/resource.md'

    globalThis.fetch = async (input) => {
      const url = new URL(String(input))
      requests.push(url)

      if (url.origin === 'https://api.github.com' && url.pathname === rootPathname) {
        return new Response(
          JSON.stringify([
            { name: 'SKILL.md', path: 'skills/weather/SKILL.md', type: 'file', download_url: skillUrl },
            { name: 'ref#?', path: 'skills/weather/ref#?', type: 'dir' },
          ]),
          { headers: { 'content-type': 'application/json' } },
        )
      }

      if (url.origin === 'https://api.github.com' && url.pathname === directoryPathname) {
        return new Response(
          JSON.stringify([
            {
              name: 'resource.md',
              path: 'skills/weather/ref#?/resource.md',
              type: 'file',
              download_url: resourceUrl,
            },
          ]),
          { headers: { 'content-type': 'application/json' } },
        )
      }

      if (url.href === skillUrl) {
        return new Response('---\nname: weather\ndescription: Nested path test\n---\nRead the weather resource.')
      }
      if (url.href === resourceUrl) {
        return new Response('Nested weather resource.')
      }

      return new Response('Not found', { status: 404 })
    }

    try {
      const { skill, warnings } = await loadSkillWithDetails({
        source: 'github',
        repo: 'opentiny/tiny-robot',
        ref: 'develop',
        path: 'skills/weather',
      })
      const directoryRequest = requests.find((url) => url.pathname === directoryPathname)

      expect(directoryRequest?.pathname).toBe(directoryPathname)
      expect(directoryRequest?.hash).toBe('')
      expect(directoryRequest && [...directoryRequest.searchParams]).toEqual([['ref', 'develop']])
      expect(skill.resources).toHaveLength(1)
      expect(skill.resources?.[0].path).toBe('ref#?/resource.md')
      expect(await skill.resources?.[0].readText?.()).toBe('Nested weather resource.')
      expect(warnings).toEqual([])
    } finally {
      globalThis.fetch = nativeFetch
    }
  })
})
