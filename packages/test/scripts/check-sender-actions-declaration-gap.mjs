import assert from 'node:assert/strict'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const testRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const consumerPath = resolve(testRoot, 'component/sender-actions/subpath.declaration-gap.ts')
const entry = '@opentiny/tiny-robot/dist/sender-actions/index.js'
const configPath = resolve(testRoot, 'tsconfig.ct.json')
const config = ts.getParsedCommandLineOfConfigFile(
  configPath,
  {},
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic(diagnostic) {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
    },
  },
)
assert.ok(config)
assert.deepEqual(config.errors, [])
assert.equal(config.options.strict, true)

const resolved = ts.resolveModuleName(entry, consumerPath, config.options, ts.sys).resolvedModule
assert.ok(resolved, 'The public JS entry must resolve before checking its declarations')
assert.equal(
  realpathSync(resolved.resolvedFileName),
  realpathSync(resolve(testRoot, '../components/dist/sender-actions/index.js')),
)

// Check the actual diagnostic without allowing @ts-expect-error to hide a different failure.
const consumer = readFileSync(consumerPath, 'utf8')
  .split('\n')
  .filter((line) => !line.startsWith('// @ts-expect-error'))
  .join('\n')
const host = ts.createCompilerHost(config.options)
const readFile = host.readFile.bind(host)
host.readFile = (path) => (resolve(path) === consumerPath ? consumer : readFile(path))
const program = ts.createProgram([consumerPath], config.options, host)
const source = program.getSourceFile(consumerPath)
assert.ok(source)
const diagnostics = ts.getPreEmitDiagnostics(program, source)
assert.equal(diagnostics.length, 1, 'Expected exactly one missing-declaration diagnostic')
const [diagnostic] = diagnostics
assert.equal(diagnostic.code, 7016)
assert.equal(diagnostic.file, source)
const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
assert.ok(message.includes(entry))
assert.ok(message.includes('Could not find a declaration file'))
console.log('Known declaration gap reproduced against ' + resolved.resolvedFileName)
console.log('TS' + diagnostic.code + ' ' + message)
