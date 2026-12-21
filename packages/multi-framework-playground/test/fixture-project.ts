import { readFileSync } from 'node:fs'
import type { Framework, PlaygroundProject } from '../src/project-link.mjs'
import { createDemoProject, runtimeAssets, runtimeModules } from '../scripts/demo-project.mjs'
import { makeProjectLink } from '../src/project-link.mjs'

const components = { vue: 'Counter.vue', react: 'Counter.tsx', angular: 'counter.component.ts' }

function fixture(name: string) {
  return readFileSync(new URL('./fixtures/examples/counter/basic/' + name, import.meta.url), 'utf8')
}

export async function fixtureLink(
  framework: Framework = 'vue',
  path = '/',
  metadata: Pick<PlaygroundProject, 'title' | 'openFile'> = {},
) {
  const entry = components[framework]
  const project = createDemoProject(
    framework,
    { entry, files: { [entry]: fixture(entry), 'shared/label.ts': fixture('shared/label.ts') } },
    metadata.title,
    framework === 'angular' ? 'default' : undefined,
  )
  const url = new URL(await makeProjectLink(new URL(path, 'http://127.0.0.1:4321'), { ...project, ...metadata }))
  return url.pathname + url.hash
}

export function fixtureImports(framework: Framework, extra: Record<string, string> = {}) {
  return (
    JSON.stringify(
      {
        imports: {
          ...Object.fromEntries(runtimeModules[framework].map((name) => [name, './' + runtimeAssets[framework]])),
          ...extra,
        },
      },
      null,
      2,
    ) + '\n'
  )
}
