import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'

export type GeneratedContent = string | Uint8Array

export function writeGeneratedFile(file: string, content: GeneratedContent) {
  if (existsSync(file) && readFileSync(file).equals(Buffer.from(content))) return
  mkdirSync(dirname(file), { recursive: true })
  const temporary = `${file}.tmp-${randomUUID()}`
  try {
    writeFileSync(temporary, content)
    renameSync(temporary, file)
  } finally {
    rmSync(temporary, { force: true })
  }
}

export function removeGeneratedPathConflicts(
  directory: string,
  files: ReadonlySet<string>,
  directories: ReadonlySet<string>,
) {
  if (!existsSync(directory)) return
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name)
    if (entry.isDirectory() ? files.has(path) : directories.has(path)) {
      rmSync(path, { recursive: entry.isDirectory() })
    }
  }
}

export function pruneGeneratedFiles(directory: string, expected: ReadonlySet<string>) {
  if (!existsSync(directory)) return
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const file = join(entry.parentPath, entry.name)
    if (!expected.has(file)) rmSync(file)
  }
}
