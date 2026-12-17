import type { ToolCallState } from './composables/useToolCall'
import type { BubbleMessage, ToolCall } from './index.type'

const skillToolNames = ['select_skills', 'load_skills', 'list_skill_files', 'read_skill_file'] as const
type SkillToolName = (typeof skillToolNames)[number]

export const getSkillToolName = (call: ToolCall) =>
  call.type === 'function' ? skillToolNames.find((name) => name === call.function?.name) : undefined

export function collectSkillCallResults(messages: Iterable<[number, BubbleMessage]>) {
  const callsById = new Map<
    string,
    { messageIndex: number; index: number; call: ToolCall; repeated: boolean; ambiguous: boolean; hasResult: boolean }
  >()
  const results = new Map<number, Map<number, BubbleMessage>>()

  for (const [messageIndex, message] of messages) {
    if (message.role === 'assistant') {
      message.tool_calls?.forEach((call, index) => {
        if (!call.id) return
        const previous = callsById.get(call.id)
        callsById.set(call.id, {
          messageIndex,
          index,
          call,
          repeated: previous !== undefined,
          ambiguous: previous !== undefined && !previous.hasResult,
          hasResult: false,
        })
      })
    }
    if (message.role !== 'tool' || message.loading || message.state?.error != null || !message.tool_call_id) continue
    const owner = callsById.get(message.tool_call_id)
    if (!owner || owner.ambiguous || typeof message.content !== 'string' || !message.content.trim()) continue
    const name = getSkillToolName(owner.call)
    if (owner.repeated && name === 'read_skill_file' && hasConflictingFile(owner.call, message.content)) continue

    owner.hasResult = true
    if (!name) continue
    const messageResults = results.get(owner.messageIndex) ?? new Map<number, BubbleMessage>()
    messageResults.set(owner.index, message)
    results.set(owner.messageIndex, messageResults)
  }
  return results
}

export type SkillCall = {
  key: string
  messageIndex: number
  name: SkillToolName
  call: ToolCall
  status?: ToolCallState['status']
  result?: string
}

export type SkillActivityEntry = SkillCall | { key: string; reasoning: string; thinking?: boolean }

const record = (value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined

const parseRecord = (source: string | undefined) => {
  try {
    return source ? record(JSON.parse(source)) : undefined
  } catch {
    return undefined
  }
}

const stringValue = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const namesFrom = (value: unknown) => (Array.isArray(value) ? value.map(stringValue).filter(Boolean) : [])

function hasConflictingFile(call: ToolCall, content: string) {
  const args = parseRecord(call.function.arguments)
  const result = parseRecord(content)
  const file = record(result?.file) ?? result
  return (['skillName', 'path'] as const).some((key) => {
    const requested = stringValue(args?.[key])
    const returned = stringValue(file?.[key])
    return requested && returned && requested !== returned
  })
}

export const isSkillToolNameFragment = (call: ToolCall) =>
  (!call.type || call.type === 'function') && skillToolNames.some((name) => name.startsWith(call.function?.name ?? ''))

export const getSkillCallNames = (call: ToolCall, rawResult?: string) => {
  const args = parseRecord(call.function.arguments)
  const requestedNames = namesFrom(Array.isArray(args?.skillNames) ? args.skillNames : [args?.skillName])
  if (requestedNames.length) return requestedNames

  const result = parseRecord(rawResult)
  switch (getSkillToolName(call)) {
    case 'select_skills':
      return namesFrom(result?.enabledSkillNames ?? result?.requestedSkillNames)
    case 'load_skills':
      return Array.isArray(result?.skills) ? namesFrom(result.skills.map((skill) => record(skill)?.name)) : []
    case 'list_skill_files':
      return Array.isArray(result?.files) ? namesFrom(result.files.map((file) => record(file)?.skillName)) : []
    case 'read_skill_file':
      return namesFrom([record(result?.file)?.skillName])
    default:
      return []
  }
}

const compactNames = (names: string[]) => (names.length > 1 ? `${names.length} 个 Skill` : names[0] || 'Skill')

const errorLabels = new Map([
  ['file_not_found', '文件未找到'],
  ['file_path_required', '缺少文件路径'],
  ['binary_file_not_readable', '该文件为二进制文件'],
  ['text_file_not_readable', '无法读取此文件'],
  ['skill_unavailable', 'Skill 不可用'],
  ['skill_not_found', 'Skill 未找到'],
  ['skill_name_required', '缺少 Skill 名称'],
  ['invalid_skill_names', 'Skill 名称无效'],
])

const errorDetail = (error: unknown) => {
  const data = record(error)
  const code = stringValue(data?.code ?? error)
  return errorLabels.get(code) || stringValue(data?.message) || code
}

const describeCall = (
  name: SkillToolName,
  args: Record<string, unknown> | undefined,
  result: ReturnType<typeof parseRecord>,
) => {
  const file = record(result?.file)
  const skill = stringValue(file?.skillName) || stringValue(args?.skillName)
  const path = stringValue(file?.path) || stringValue(args?.path)
  const filename = path.split('/').filter(Boolean).at(-1)
  const target = [skill, path].filter(Boolean).join(' / ') || 'Skill 文件'

  switch (name) {
    case 'select_skills': {
      const names = namesFrom(result?.enabledSkillNames ?? result?.requestedSkillNames ?? args?.skillNames)
      const unavailable = namesFrom(result?.unresolvedSkillNames)
      return {
        progress: `正在选择 ${compactNames(names)}`,
        approval: `选择 ${names.join('、') || 'Skill'}`,
        label: names.length ? `已选择 ${names.join('、')}` : '未选择 Skill',
        summary: names.length ? `已选择 ${compactNames(names)}` : '未选择 Skill',
        failure: unavailable.length && names.length ? '部分 Skill 无法启用' : '选择 Skill 失败',
        failureDetail: unavailable.length ? `${unavailable.join('、')}不可用` : undefined,
      }
    }
    case 'load_skills': {
      const skills = Array.isArray(result?.skills) ? result.skills.map(record) : undefined
      const names = skills ? skills.map((item) => stringValue(item?.name)).filter(Boolean) : namesFrom(args?.skillNames)
      const failed = skills?.filter((item) => item?.status === 'failed') ?? []
      return {
        progress: `正在加载 ${compactNames(names)}`,
        approval: `加载 ${names.join('、') || 'Skill'}`,
        label: `已加载 ${names.join('、') || 'Skill'}`,
        summary: `已加载 ${compactNames(names)}`,
        failure: failed.length && failed.length !== skills?.length ? '部分 Skill 加载失败' : '加载 Skill 失败',
        failureDetail: failed
          .map((item) => [stringValue(item?.name), errorDetail(item?.error)].filter(Boolean).join(' · '))
          .join('、'),
      }
    }
    case 'list_skill_files': {
      const count = Array.isArray(result?.files) ? result.files.length : undefined
      const summary = count === undefined ? '已查看文件列表' : `已找到 ${count} 个文件`
      return {
        progress: skill ? `正在查看 ${skill} 的文件` : '正在查看 Skill 文件列表',
        approval: skill ? `查看 ${skill} 的文件` : '查看文件列表（未指定 Skill，可能列出全部）',
        label: skill ? `${summary} · ${skill}` : summary,
        summary,
        failure: '查看文件列表失败',
      }
    }
    case 'read_skill_file':
      return {
        progress: `正在读取 ${filename || 'Skill 文件'}`,
        approval: `读取 ${target}`,
        label: `已读取 ${target}`,
        summary: '已读取 1 个文件',
        failure: '读取文件失败',
        failureLabel: `读取 ${target} 失败`,
        fileKey: path ? JSON.stringify([skill, path]) : undefined,
      }
  }
}

export const getSkillStep = (entry: SkillCall) => {
  const result = parseRecord(entry.result)
  const copy = describeCall(
    entry.name,
    parseRecord(entry.call.function.arguments),
    entry.status === 'awaiting-approval' ? undefined : result,
  )
  if (entry.status === 'awaiting-approval' && entry.call.id) {
    const summary = copy.progress.replace(/^正在/, '等待确认 · ')
    const label = `等待确认 · ${copy.approval}`
    return { kind: 'approval' as const, label, summary: entry.name === 'list_skill_files' ? label : summary }
  }
  if (entry.status === 'running') {
    return { kind: 'running' as const, label: copy.progress, summary: copy.progress }
  }
  const detail = copy.failureDetail || errorDetail(result?.error) || (result?.error ? stringValue(result.message) : '')
  if (result?.error || copy.failureDetail || entry.status === 'failed') {
    return {
      kind: 'failed' as const,
      label: copy.failureLabel ?? copy.failure,
      summary: copy.failure,
      detail: detail || undefined,
    }
  }
  if (entry.status === 'cancelled' || entry.status === 'denied') {
    const summary = entry.status === 'denied' ? 'Skill 调用已拒绝' : 'Skill 调用已取消'
    return { kind: 'stopped' as const, label: summary, summary }
  }
  if (entry.status === 'success' || result) {
    return {
      kind: 'done' as const,
      label: copy.label,
      summary: copy.summary,
      fileKey: entry.name === 'read_skill_file' ? (copy.fileKey ?? entry.key) : undefined,
    }
  }
  const waiting = '等待工具结果'
  return { kind: 'pending' as const, label: waiting, summary: waiting }
}

export const summarizeSkillSteps = (steps: ReturnType<typeof getSkillStep>[], inProgress: boolean) => {
  const approvals = steps.filter((step) => step.kind === 'approval')
  if (approvals.length > 1) return `${approvals.length} 项等待确认`
  if (approvals.length === 1) return approvals[0].summary

  const running = steps.filter((step) => step.kind === 'running').at(-1)
  if (running) return running.summary
  if (inProgress) return '正在处理 Skill'

  const failed = steps.filter((step) => step.kind === 'failed')
  if (failed.length) return failed.length === 1 ? failed[0].summary : `${failed.length} 个步骤失败`

  const files = new Set(steps.flatMap((step) => (step.fileKey ? [step.fileKey] : [])))
  if (files.size) return `已读取 ${files.size} 个文件`
  return steps.at(-1)?.summary ?? ''
}
