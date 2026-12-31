import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { syncHostSources } from './demo-sources.mjs'
import { hosts } from './projects.mjs'

function fixture(context) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'trchat-hosts-'))
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  return { checkout: path.join(directory, 'demo path'), destination: path.join(directory, 'projects') }
}

function write(root, relative, contents) {
  const file = path.join(root, relative)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, contents)
}

test('从同一 demo 检出准备宿主与共享目录，并保留已有候选安装', (context) => {
  const fixturePaths = fixture(context)
  const { checkout, destination } = fixturePaths
  const react = hosts.find((host) => host.id === 'react')
  const shared = 'examples/web-component-shared/shell.js'
  const manifest = path.join(react.directory, 'package.json')
  const previous = path.join(react.directory, 'src/old.tsx')
  const entry = path.join(react.directory, 'src/main.tsx')
  const marker = path.join(react.directory, 'public/candidate.json')
  const localEnv = path.join(react.directory, '.env.local')
  write(checkout, shared, 'shared')
  write(checkout, manifest, '{"name":"host"}')
  write(checkout, previous, 'old source')
  write(checkout, entry, 'first source')
  write(checkout, marker, 'old marker')
  write(checkout, localEnv, 'local data')

  syncHostSources([react], fixturePaths)
  assert.equal(fs.readFileSync(path.join(destination, shared), 'utf8'), 'shared')
  assert.equal(fs.readFileSync(path.join(destination, entry), 'utf8'), 'first source')
  assert.equal(fs.existsSync(path.join(destination, marker)), false)
  assert.equal(fs.existsSync(path.join(destination, localEnv)), false)

  write(destination, manifest, '{"name":"host","dependencies":{"chat":"file:local.tgz"}}')
  write(destination, marker, '{"id":"candidate"}')
  write(checkout, entry, 'next source')
  fs.unlinkSync(path.join(checkout, previous))

  syncHostSources([react], fixturePaths)
  assert.equal(
    fs.readFileSync(path.join(destination, manifest), 'utf8'),
    '{"name":"host","dependencies":{"chat":"file:local.tgz"}}',
  )
  assert.equal(fs.readFileSync(path.join(destination, marker), 'utf8'), '{"id":"candidate"}')
  assert.equal(fs.readFileSync(path.join(destination, entry), 'utf8'), 'next source')
  assert.deepEqual(fs.readdirSync(path.join(destination, react.directory, 'src')), ['main.tsx'])
  assert.equal(fs.readFileSync(path.join(checkout, manifest), 'utf8'), '{"name":"host"}')
})

test('demo 快照缺少所选宿主时报出具体清单路径', (context) => {
  const fixturePaths = fixture(context)
  const js = hosts.find((host) => host.id === 'js')
  write(fixturePaths.checkout, 'examples/web-component-shared/shell.js', '')
  assert.throws(() => syncHostSources([js], fixturePaths), /web-component-js[/\\]package\.json/)
})
