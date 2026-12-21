import { constants, cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { compileAngular } from './angular.js'
import {
  pruneGeneratedFiles,
  removeGeneratedPathConflicts,
  writeGeneratedFile,
  type GeneratedContent,
} from './generated-files.js'
import { demoRegistryPath, prepareExamples } from './prepare.js'

export async function createDemoSnapshot(
  examplesDir: string,
  autoRegister: boolean,
  cacheRoot = examplesDir,
  playgroundExamples: readonly string[] = [],
  writePlaygroundManifest = true,
) {
  const { files, angularFiles, registry, snippets, playground, exampleIds } = prepareExamples(
    examplesDir,
    autoRegister,
    playgroundExamples,
  )
  mkdirSync(cacheRoot, { recursive: true })
  const directory = mkdtempSync(join(cacheRoot, '.demo-snapshot-'))
  const generatedDir = join(directory, '.generated')
  const angularDir = join(directory, '.angular')
  const output = new Map<string, GeneratedContent>()

  function dispose() {
    process.off('exit', dispose)
    rmSync(directory, { recursive: true, force: true })
  }

  function write(path: string, content: GeneratedContent) {
    writeGeneratedFile(join(directory, path), content)
    output.set(path, content)
  }

  process.once('exit', dispose)
  try {
    for (const [file, content] of files) write(join('.generated', file), content)
    const angular = await compileAngular(
      generatedDir,
      angularDir,
      angularFiles.map((file) => join(generatedDir, file)),
      (file) => {
        const path = relative(generatedDir, file)
        const content = files.get(path)
        if (content === undefined) throw new Error(`找不到 Angular 示例样式引用的文件：${file}`)
        const target = join('public', 'angular-assets', path)
        if (!output.has(target)) write(target, content)
        return './angular-assets/' + path.split(sep).map(encodeURIComponent).join('/')
      },
    )
    for (const [file, content] of angular) write(relative(directory, file), content)

    // Angular emits JS and resolves template/style resources from the source snapshot.
    // Keep other relative runtime assets beside that JS.
    for (const [file, content] of files) {
      const target = join('.angular', file)
      if (!/\.(?:vue|tsx?|mts|cts)$/.test(file) && !output.has(target)) write(target, content)
    }

    if (registry !== undefined) write(relative(directory, demoRegistryPath(directory)), registry)

    if (writePlaygroundManifest && playground.size) {
      write('public/playground.json', JSON.stringify(Object.fromEntries(playground)))
    }
    return { directory, output, snippets, playground, exampleIds, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

export function publishDevSnapshot(outputDir: string, snapshot: Awaited<ReturnType<typeof createDemoSnapshot>>) {
  const root = resolve(outputDir)
  const managed = ['.generated', '.angular', 'public']
  const expected = new Set([...snapshot.output.keys()].map((path) => join(root, path)))
  const directories = new Set<string>()
  for (const file of expected) {
    for (let parent = dirname(file); parent !== root && !directories.has(parent); parent = dirname(parent)) {
      directories.add(parent)
    }
  }
  // Keep the live tree in place on success so Vite can detect individual file changes.
  const backup = mkdtempSync(join(dirname(root), '.demo-backup-'))
  let preserveBackup = false
  try {
    for (const name of managed) {
      const directory = join(root, name)
      if (existsSync(directory)) {
        cpSync(directory, join(backup, name), {
          recursive: true,
          mode: constants.COPYFILE_FICLONE,
          preserveTimestamps: true,
        })
      }
    }

    try {
      for (const name of managed) removeGeneratedPathConflicts(join(root, name), expected, directories)
      // Publish a registry only after its files are ready, then remove stale modules.
      for (const [path, content] of snapshot.output) writeGeneratedFile(join(root, path), content)
      for (const name of managed) pruneGeneratedFiles(join(root, name), expected)
    } catch (error) {
      try {
        for (const name of managed) {
          const directory = join(root, name)
          const saved = join(backup, name)
          if (existsSync(directory)) renameSync(directory, join(backup, `failed-${name}`))
          if (existsSync(saved)) renameSync(saved, directory)
        }
      } catch (rollbackError) {
        preserveBackup = true
        throw new AggregateError([error, rollbackError], `无法恢复上一次预览输出，备份目录：${backup}`)
      }
      throw error
    }
  } finally {
    if (!preserveBackup) {
      try {
        rmSync(backup, { recursive: true, force: true, maxRetries: 2 })
      } catch (error) {
        // Cleanup cannot change the result of publishing the live files.
        process.emitWarning(`无法清理预览备份目录：${backup}（${error}）`)
      }
    }
  }
}
