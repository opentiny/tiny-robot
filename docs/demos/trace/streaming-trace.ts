import { completionToTraceItems, type TraceEvent, type TraceItem, type TraceItemStatus } from '@opentiny/tiny-robot-kit'
import type { TrajectoryItem } from '@opentiny/tiny-robot/vanilla'

type StageKind = 'waiting' | 'reasoning' | 'response'

interface Stage {
  kind: StageKind
  startTime: number
  endTime: number
  text: string
  status: TraceItemStatus
}

interface RequestStages {
  inputs: TrajectoryItem[]
  stages: Stage[]
  outputRole: string
  userSubmittedAt?: number
  settled: boolean
}

const roleLabels: Record<string, { label: string; type: string }> = {
  user: { label: '用户', type: 'info' },
  system: { label: '上下文', type: 'success' },
  developer: { label: '上下文', type: 'success' },
  assistant: { label: '助手', type: 'analysis' },
  tool: { label: '工具', type: 'warning' },
}

const modelLabel = { label: '模型', type: 'model' }
const stageInfo = {
  waiting: { type: 'model_request', phase: '等待响应', text: '等待模型响应' },
  reasoning: { type: 'analysis', phase: '推理', text: '模型正在推理' },
  response: { type: 'message', phase: '回复', text: '生成回复' },
} as const

function labelForRole(role: string) {
  return roleLabels[role] ?? { ...modelLabel, label: role }
}

function hasDisplayText(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0
  if (Array.isArray(value)) return value.some((part) => hasDisplayText(part))
  return value !== undefined && value !== null
}

/** 保留真实输入角色，并按本示例单个 choice 的分片到达时间划分输出阶段。 */
export function createStreamingTraceView(
  initialMessageTimes: readonly (number | undefined)[] = [],
  initialItems: readonly TrajectoryItem[] = [],
) {
  const requests = new Map<string, RequestStages>()
  let hasPreparedRequest = false
  let pendingUserSubmittedAt: number | undefined

  function reset(): void {
    requests.clear()
    hasPreparedRequest = false
    pendingUserSubmittedAt = undefined
  }

  function recordUserSubmitted(timestamp: number): void {
    pendingUserSubmittedAt = timestamp
  }

  function record(event: TraceEvent): void {
    if (event.type === 'request.started') {
      requests.set(event.requestId, {
        inputs: [],
        stages: [
          { kind: 'waiting', startTime: event.startedAt, endTime: event.startedAt, text: '', status: 'running' },
        ],
        outputRole: 'assistant',
        userSubmittedAt: pendingUserSubmittedAt,
        settled: false,
      })
      pendingUserSubmittedAt = undefined
      return
    }

    const request = requests.get(event.requestId)
    if (!request || request.settled) return
    if (event.type === 'request.prepared') {
      // 新用户轮次只追加本轮输入；工具续请求只保留模型和工具阶段，避免重复显示原用户消息。
      const latestUserIndex = event.request.messages.findLastIndex((message) => message.role === 'user')
      const latestToolIndex = event.request.messages.findLastIndex((message) => message.role === 'tool')
      const isToolContinuation = latestToolIndex > latestUserIndex
      const inputStartIndex = isToolContinuation ? latestUserIndex + 1 : latestUserIndex
      const indexedMessages = event.request.messages
        .map((message, index) => ({ message, index }))
        .filter(
          ({ message, index }) =>
            !hasPreparedRequest ||
            index >= inputStartIndex ||
            message.role === 'system' ||
            message.role === 'developer',
        )
      const isFirstRequest = !hasPreparedRequest
      const traceMessages = indexedMessages.filter(
        ({ message }) => message.role !== 'tool' && hasDisplayText(message.content),
      )
      const messages = traceMessages.map(({ message }) => message)
      hasPreparedRequest = true
      const inputPrefix = `${event.requestId}:input`
      request.inputs = completionToTraceItems(
        { messages, startedAt: event.timestamp },
        {
          idPrefix: inputPrefix,
          includeRequest: false,
          includeReasoning: false,
          includeToolCalls: false,
        },
      ).map((item, index) => {
        const message = messages[index]
        const role = message.role ?? 'message'
        const originalIndex = traceMessages[index].index
        const observedAt =
          role === 'user' && originalIndex === latestUserIndex
            ? request.userSubmittedAt
            : isFirstRequest
              ? initialMessageTimes[originalIndex]
              : undefined
        const timestamp = observedAt ?? event.timestamp
        const timeSource =
          observedAt === undefined ? '请求准备时首次观察' : role === 'user' ? '用户提交' : '初始消息创建'
        return {
          ...item,
          // completionToTraceItems keeps explicit message IDs unchanged. Prefix every
          // request's inputs here so a fallback such as `user-0` cannot collide across turns.
          id: `${inputPrefix}:${item.id}`,
          ...labelForRole(role),
          // 记录实际观测时刻；缺少创建时间时标明请求准备时首次观察。
          startTime: timestamp,
          endTime: timestamp,
          details: {
            source: role,
            input: message,
            preview: item.message,
            时间来源: timeSource,
            timing: { totalMs: 0 },
          },
          meta: { ...item.meta, turnId: event.turnId, traceRequestId: event.requestId, traceKind: 'input', role },
        }
      })
      return
    }
    let current = request.stages[request.stages.length - 1]
    if (event.type === 'request.chunk') {
      const timestamp = Math.max(current.endTime, event.timestamp)
      // 本地 Provider 固定输出 index: 0；空的角色声明和用量分片不会切换阶段。
      const choice = event.chunk.choices?.find((item) => (item.index ?? 0) === 0)
      const role = choice?.delta?.role ?? choice?.message?.role
      if (typeof role === 'string') request.outputRole = role
      for (const [field, kind] of [
        ['reasoning_content', 'reasoning'],
        ['content', 'response'],
      ] as const) {
        const delta = choice?.delta?.[field]
        const full = choice?.message?.[field]
        const text = typeof delta === 'string' && delta ? delta : typeof full === 'string' ? full : ''
        if (!text) continue
        if (current.kind !== kind) {
          current.endTime = timestamp
          current.status = 'success'
          current = { kind, startTime: timestamp, endTime: timestamp, text: '', status: 'running' }
          request.stages.push(current)
        }
        current.text = typeof delta === 'string' && delta ? current.text + text : text
      }
      current.endTime = timestamp
    } else if (event.type === 'request.ended') {
      current.endTime = Math.max(current.endTime, event.completedAt)
      current.status = event.status
      request.settled = true
    }
  }

  function getItems(snapshot: readonly TraceItem[]): TrajectoryItem[] {
    const modelRequests = snapshot.filter((item) => item.type === 'model_request')
    const retainedIds = new Set(modelRequests.map((item) => item.meta?.traceRequestId))
    for (const [id, request] of requests) {
      // clearHistory 后清理已结束的阶段；尚未准备好输入的活跃请求仍需保留。
      if (request.settled && !retainedIds.has(id)) requests.delete(id)
    }

    const generatedItems = modelRequests.flatMap((item) => {
      const requestId = item.meta?.traceRequestId
      const request = typeof requestId === 'string' ? requests.get(requestId) : undefined
      if (!request) return [item]
      const stages = request.stages.map((stage, index): TrajectoryItem => {
        const config = stageInfo[stage.kind]
        const text = stage.text || config.text
        return {
          id: `${item.id}:stage-${index}`,
          type: config.type,
          ...(stage.kind === 'waiting' ? modelLabel : labelForRole(request.outputRole)),
          message: text,
          startTime: stage.startTime,
          endTime: stage.endTime,
          details: {
            status: stage.status,
            source: stage.kind === 'waiting' ? requestId : request.outputRole,
            model: item.details?.model,
            preview: text,
            阶段: config.phase,
            ...(stage.kind === 'waiting' ? { input: item.details?.request } : {}),
            ...(stage.kind === 'response' ? { output: text, usage: item.details?.usage } : {}),
            timing: { totalMs: stage.endTime - stage.startTime },
            请求汇总: { status: item.details?.status, usage: item.details?.usage, timing: item.details?.timing },
            ...(stage.status === 'error' || stage.status === 'cancelled' ? { error: item.details?.error } : {}),
          },
          meta: { ...item.meta, stage: stage.kind, ...(stage.kind === 'waiting' ? {} : { role: request.outputRole }) },
        }
      })
      return [...request.inputs, ...stages]
    })
    if (!initialItems.length) return generatedItems
    if (!modelRequests.length) return [...initialItems]
    const hasInitialItems = initialItems.every((initialItem) =>
      generatedItems.some(
        (item) =>
          item.meta?.traceKind === 'input' && item.message === initialItem.message && item.meta?.role === 'assistant',
      ),
    )
    return hasInitialItems ? generatedItems : [...initialItems, ...generatedItems]
  }

  return { record, getItems, recordUserSubmitted, reset }
}
