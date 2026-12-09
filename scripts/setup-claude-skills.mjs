import { lstat, mkdir, realpath, stat, symlink } from 'node:fs/promises'
import { dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../.agents/skills', import.meta.url))
const destination = fileURLToPath(new URL('../.claude/skills', import.meta.url))
const windows = process.platform === 'win32'

try {
  if (!(await stat(source)).isDirectory()) {
    throw new Error('.agents/skills 必须是目录。')
  }
  await mkdir(dirname(destination), { recursive: true })

  try {
    const target = windows ? source : relative(dirname(destination), source)
    await symlink(target, destination, windows ? 'junction' : 'dir')
  } catch (error) {
    if (error.code !== 'EEXIST') throw error

    const existing = await lstat(destination)
    const target = existing.isSymbolicLink() && (await realpath(destination).catch(() => null))
    if (target !== (await realpath(source))) {
      throw new Error('.claude/skills 已存在。请先移走现有目录或链接，再重新运行。')
    }
  }

  console.log('.claude/skills → .agents/skills')
} catch (error) {
  if (process.argv.includes('--from-install')) {
    console.warn(`已跳过 Claude Code 技能设置：${error.message}`)
  } else {
    console.error(`Claude Code 技能设置失败：${error.message}`)
    process.exitCode = 1
  }
}
