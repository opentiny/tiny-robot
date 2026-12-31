import { finalAnswerStart } from './finalAnswer'
import type { BubblePart, BubblePartContext, BubbleStepCollapseOptions, BubbleToolCallPart } from './types'
import type { Entry } from './resolveParts'

function status(part: BubbleToolCallPart) {
  const calls = part.parent.state?.toolCall as Record<string, { status?: string }> | undefined
  return calls?.[part.toolCall.id]?.status
}

const skillNames = new Set(['load_skills', 'list_skill_files', 'read_skill_file'])
const ordinaryStates = new Set(['running', 'success', 'denied', 'cancelled'])

function defaultCollapse(part: BubblePart, isCompleted: boolean) {
  if (part.type === 'content') return isCompleted && part.content.type === 'text'
  if (part.type === 'reasoning') return true
  if (part.type !== 'tool_call') return false
  const call = part.toolCall
  if (call.type !== 'function' || !call.id || !call.function?.name) return false
  const state = status(part)
  return state ? ordinaryStates.has(state) : !!part.result || skillNames.has(call.function.name)
}

function protectedPart(part: BubblePart) {
  if (part.type === 'content') return part.content.type === 'ask_user'
  if (part.type !== 'tool_call') return false
  const state = status(part)
  return state === 'awaiting-approval' || state === 'failed' || part.toolCall.function?.name === 'ask_user'
}

export interface StepGroup {
  parts: BubblePart[]
}

export interface Row {
  entry: Entry
  group?: StepGroup
}

/** 所有单元保持同级，分组变化时无需移动或重建交互组件。 */
export function composeParts(
  entries: Entry[],
  context: BubblePartContext,
  options: boolean | BubbleStepCollapseOptions | undefined,
  custom: ReadonlyMap<string, unknown>,
): Row[] {
  const shouldCollapse = typeof options === 'object' && options?.shouldCollapse
  const start = options ? finalAnswerStart(context) : undefined
  const isCompleted = start !== undefined
  let group: StepGroup | undefined
  let index = -1
  return entries.map((entry) => {
    if (entry.type !== 'legacy') {
      index++
      const isFinalAnswer = start !== undefined && entry.messageIndex >= start && entry.type === 'content'
      const collapse = shouldCollapse
        ? shouldCollapse(entry, { ...context, index, isCompleted, isFinalAnswer })
        : options && !custom.has(entry.key) && defaultCollapse(entry, isCompleted)
      if (collapse && !isFinalAnswer && !protectedPart(entry)) {
        group ??= { parts: [] }
        group.parts.push(entry)
        return { entry, group }
      }
    }
    group = undefined
    return { entry }
  })
}

export function groupLabel({ parts }: StepGroup) {
  const calls = parts.filter((part): part is BubbleToolCallPart => part.type === 'tool_call')
  const running = calls.find((part) => status(part) === 'running')
  const last = parts[parts.length - 1]
  if (last.type === 'reasoning' && last.parent.state?.thinking) return '正在思考'
  if (running) return '正在调用 ' + running.toolCall.function.name + '（' + calls.length + ' 次工具调用）'
  if (calls.length) return '已调用 ' + calls.length + ' 次工具'
  return parts.every((part) => part.type === 'reasoning') ? '思考过程' : '查看执行过程'
}
