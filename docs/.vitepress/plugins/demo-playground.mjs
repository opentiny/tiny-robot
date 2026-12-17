import { fileURLToPath } from 'node:url'
import { collectPlaygroundExamples } from '@opentiny/vitepress-plugin-multi-framework-demo/playground-sources'
import { createPlaygroundUrl } from '@opentiny/tiny-robot-multi-framework-playground/project-url'

export const playgroundPath = '/demo-playground/index.html'

export async function createPlaygroundLinks(base) {
  const examplesDir = fileURLToPath(new URL('../../demos/multi-framework', import.meta.url))
  const { 'counter-basic': counter } = collectPlaygroundExamples(examplesDir, ['counter-basic'])
  const url = new URL(base.replace(/\/$/, '') + playgroundPath, 'https://docs.opentiny.design')
  const links = await Promise.all(
    Object.entries(counter).map(async ([framework, source]) => {
      const link = await createPlaygroundUrl(url, {
        ...source,
        framework,
        title: '计数器',
        componentExport: framework === 'angular' ? 'Counter' : 'default',
      })
      return [framework, new URL(link).hash]
    }),
  )
  return { 'multi-framework-counter': Object.fromEntries(links) }
}
