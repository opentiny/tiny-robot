import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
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
