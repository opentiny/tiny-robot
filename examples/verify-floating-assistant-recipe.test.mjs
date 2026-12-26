import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

for (const framework of ['react', 'angular']) {
  test(`${framework}: the README floating-assistant copy recipe compiles independently`, () => {
    const app = fileURLToPath(new URL(`./tr-chat-app-${framework}/`, import.meta.url))
    const readme = readFileSync(join(app, 'README.md'), 'utf8')
    const recipe = readme.match(/将本项目 `src\/chat\/` 中的 (.+?) 放入宿主的 `src\/chat\/`/)
    assert.ok(recipe, 'README must specify the floating-assistant copy list')
    const files = [...recipe[1].matchAll(/`([^`]+)`/g)].map((match) => match[1])
    assert.ok(files.length > 0)
    const root = mkdtempSync(join(tmpdir(), `tr-chat-recipe-${framework}-`))
    try {
      const dest = join(root, 'src/chat')
      mkdirSync(dest, { recursive: true })
      for (const file of files) {
        assert.equal(file, basename(file), 'copy only the documented chat files')
        cpSync(join(app, 'src/chat', file), join(dest, file))
      }
      if (framework === 'react') {
        assert.match(readme, /将 `src\/custom-elements\.d\.ts` 复制到宿主的 `src\/`/)
        cpSync(join(app, 'src/custom-elements.d.ts'), join(root, 'src/custom-elements.d.ts'))
      }
      symlinkSync(join(app, 'node_modules'), join(root, 'node_modules'), 'junction')
      const config = JSON.parse(readFileSync(join(app, 'tsconfig.json'), 'utf8'))
      writeFileSync(
        join(root, 'tsconfig.json'),
        JSON.stringify({ ...config, include: ['src/chat/**/*', 'src/*.d.ts'] }),
      )
      const require = createRequire(join(app, 'package.json'))
      const angularPackage = framework === 'angular' ? require.resolve('@angular/compiler-cli/package.json') : null
      const command = angularPackage
        ? join(dirname(angularPackage), JSON.parse(readFileSync(angularPackage, 'utf8')).bin.ngc)
        : require.resolve('typescript/bin/tsc')
      const result = spawnSync(process.execPath, [command, '--noEmit', '-p', join(root, 'tsconfig.json')], {
        cwd: root,
        encoding: 'utf8',
        timeout: 120_000,
      })
      assert.equal(result.status, 0, `${result.error ?? ''}\n${result.stdout}\n${result.stderr}`)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}

test('best-practice bridge reference copies its dependencies and requires the host runtime', () => {
  const guidePath = fileURLToPath(new URL('../docs/src/best-practices/quick-assist-with-tr-chat.md', import.meta.url))
  const guide = readFileSync(guidePath, 'utf8')
  const section = guide.match(/## 通用桥接层参考实现\n([\s\S]+?)\n## (?:多技术栈落地对照|原生 HTML 接入)/)
  assert.ok(section)
  const sources = [...section[1].matchAll(/^<<< (\S+) /gm)].map((match) => resolve(dirname(guidePath), match[1]))
  // The maintenance guide points to the branch's source files rather than using VitePress snippet includes.
  if (sources.length === 0) {
    const repository = fileURLToPath(new URL('../', import.meta.url))
    for (const match of section[1].matchAll(
      /https:\/\/github\.com\/opentiny\/tiny-robot\/blob\/release\/v1\.1\.x\/(examples\/tr-chat-app-react\/src\/chat\/[\w.-]+\.ts)/g,
    )) {
      sources.push(join(repository, match[1]))
    }
  }
  assert.ok(sources.length > 0, 'guide must point to copyable bridge source files')
  const app = fileURLToPath(new URL('./tr-chat-app-react/', import.meta.url))
  const root = mkdtempSync(join(tmpdir(), 'tr-chat-bridge-recipe-'))
  try {
    const dest = join(root, 'src/chat')
    mkdirSync(dest, { recursive: true })
    for (const source of sources) cpSync(source, join(dest, basename(source)))
    symlinkSync(join(app, 'node_modules'), join(root, 'node_modules'), 'junction')
    writeFileSync(
      join(dest, 'contract.ts'),
      `import type { QuickAssistChatBridgeOptions } from './quick-assist-bridge'
// @ts-expect-error a host must provide a runtime getter even before mounting
const invalid: Pick<QuickAssistChatBridgeOptions, 'getRuntime'> = {}
void invalid
`,
    )
    const config = JSON.parse(readFileSync(join(app, 'tsconfig.json'), 'utf8'))
    writeFileSync(join(root, 'tsconfig.json'), JSON.stringify({ ...config, include: ['src/chat/**/*'] }))
    const require = createRequire(join(app, 'package.json'))
    const result = spawnSync(
      process.execPath,
      [require.resolve('typescript/bin/tsc'), '--noEmit', '-p', join(root, 'tsconfig.json')],
      {
        cwd: root,
        encoding: 'utf8',
        timeout: 120_000,
      },
    )
    assert.equal(result.status, 0, `${result.error ?? ''}\n${result.stdout}\n${result.stderr}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('best-practice verification exits when browser smoke fails', () => {
  const guide = readFileSync(
    new URL('../docs/src/best-practices/quick-assist-with-tr-chat.md', import.meta.url),
    'utf8',
  )
  assert.match(guide, /^node examples\/verify-quick-assist-tr-chat\.cjs \|\| exit 1$/m)
})

test('best-practice guide states the custom runtime navigation contract', () => {
  const guide = readFileSync(
    new URL('../docs/src/best-practices/quick-assist-with-tr-chat.md', import.meta.url),
    'utf8',
  )
  assert.match(guide, /自定义 Runtime 必须提供 `conversationNavigationRevision`/)
  assert.match(guide, /每次会话切换[^。]*同步递增 1/)
  assert.match(guide, /A→B→A/)
  assert.match(guide, /`useChatRuntimeFromConversation`[^。]*已满足/)
})
