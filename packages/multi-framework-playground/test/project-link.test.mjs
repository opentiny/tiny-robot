import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { createDemoProject } from '../scripts/demo-project.mjs'
import { makeProjectLink, readProjectSnapshot } from '../src/project-link.mjs'

const base = new URL('https://example.com/docs/playground/index.html')
const importMap = 'import-map.json'
const helper = 'nested/helper.ts'
const projects = [
  createDemoProject('vue', { entry: 'Counter.vue', files: { 'Counter.vue': '<template>Vue</template>' } }),
  createDemoProject('react', {
    entry: 'Counter.tsx',
    files: { 'Counter.tsx': 'export default function Counter() { return null }' },
  }),
  createDemoProject(
    'angular',
    { entry: 'counter.component.ts', files: { 'counter.component.ts': 'export class Counter {}' } },
    undefined,
    'Counter',
  ),
  { framework: 'vue', entry: 'start.js', files: { 'start.js': '', [importMap]: '{"imports": {}}' } },
]

for (const entry of projects) {
  for (const [label, metadata] of [
    ['without optional fields', {}],
    ['with title only', { title: '独立计数器' }],
    ['with openFile only', { openFile: helper }],
    ['with both fields', { title: '独立计数器', openFile: importMap }],
  ]) {
    test(`round-trips ${entry.entry} ${label}`, async () => {
      const project = {
        ...entry,
        ...metadata,
        files: { ...entry.files, [helper]: 'export const label = "跨文件源码"' },
      }
      const url = new URL(await makeProjectLink(base, project))
      assert.match(url.hash, /^#code=v2\./)
      assert.equal(url.pathname, base.pathname)
      assert.deepEqual(await readProjectSnapshot(url.hash), project)
    })
  }
}

function packedHash(payload) {
  return '#code=v2.' + gzipSync(JSON.stringify(payload)).toString('base64url')
}

test('round-trips a documentation project whose link exceeds 8 KiB', async () => {
  const helpers = Array.from({ length: 300 }, (_, index) => createHash('sha256').update(String(index)).digest('hex'))
  const project = { ...projects[0], files: { ...projects[0].files, 'data.json': JSON.stringify(helpers) } }
  const link = new URL(await makeProjectLink(base, project))
  assert.ok(link.href.length > 8192)
  assert.deepEqual(await readProjectSnapshot(link.hash), project)
})

test('round-trips a project-wide stylesheet nested in the file list', async () => {
  const stylesheet = 'styles/base.css'
  const project = { ...projects[0], stylesheet, files: { ...projects[0].files, [stylesheet]: 'body { color: navy; }' } }
  const link = new URL(await makeProjectLink(base, project))
  assert.deepEqual(await readProjectSnapshot(link.hash), project)
})

const valid = projects[0]
const { files } = valid
const cases = {
  'unknown framework': { ...valid, framework: 'svelte' },
  'missing entry': { ...valid, entry: 'missing.vue' },
  'Vue entry paired with React': { ...valid, framework: 'react' },
  'unsupported entry extension': { ...valid, entry: importMap },
  'entry traversal': { ...valid, entry: '../Counter.vue' },
  'invalid named export': { ...valid, componentExport: 'invalid name' },
  'stylesheet missing from source files': { ...valid, stylesheet: 'missing.css' },
  'stylesheet without a CSS extension': { ...valid, stylesheet: 'Counter.vue' },
  'stylesheet on a custom startup script': {
    ...projects[3],
    stylesheet: 'style.css',
    files: { ...projects[3].files, 'style.css': '' },
  },
  'missing import map': { ...valid, files: { 'Counter.vue': files['Counter.vue'] } },
  'array instead of file map': { ...valid, files: ['Counter.vue', importMap] },
  'non-text source': { ...valid, files: { ...files, 'nested/not-text.ts': 1 } },
  'parent traversal in file path': { ...valid, files: { ...files, '../helper.ts': '' } },
  'title of the wrong type': { ...valid, title: false },
  'openFile missing from source files': { ...valid, openFile: 'missing.ts' },
}

for (const [label, malformed] of Object.entries(cases)) {
  test(`rejects ${label} when encoding and when reading a crafted link`, async () => {
    await assert.rejects(makeProjectLink(base, malformed), /项目格式无效/)
    await assert.rejects(readProjectSnapshot(packedHash(malformed)), /无法打开/)
  })
}

test('rejects corrupt, unsupported, and oversized links', async () => {
  for (const hash of ['#code=v2.broken', '#code=v1.unsupported', '#code=v2.' + 'a'.repeat(32768)]) {
    await assert.rejects(readProjectSnapshot(hash), /无法打开/)
  }

  const overInflatedLimit = { ...valid, files: { ...files, 'large.ts': 'x'.repeat(256 * 1024) } }
  await assert.rejects(makeProjectLink(base, overInflatedLimit), /源码过长/)
  await assert.rejects(readProjectSnapshot(packedHash(overInflatedLimit)), /无法打开/)
  await assert.rejects(makeProjectLink(new URL('https://example.com/' + 'a'.repeat(32768)), valid), /源码过长/)
})
