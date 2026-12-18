import type { ChatConversationInfo, ChatMessageItem } from '../base'
import type { ChatRuntimeActionErrorPayload, ChatSendPayload } from '../commands'
import type { ChatRightAsidePanelId } from './options'
import type {
  LayoutFloatingDragDetail,
  LayoutFloatingResizeDetail,
  LayoutFloatingState,
  McpExtensionFormMode,
  McpExtensionFormValue,
  HistoryMenuItem,
  PromptProps,
  ExtensionManagerActionEvent,
  ExtensionManagerNameClickEvent,
  ExtensionManagerTabChangeEvent,
  ModelSelectorFeatureValue,
  ModelSelectorFeatureValues,
} from '@opentiny/tiny-robot'

export interface ChatAsideOpenChangePayload {
  readonly open: boolean
  readonly source: 'user' | 'viewport'
}

export interface ChatSwitchConversationPayload {
  readonly conversationId: string
}

export interface ChatRenameConversationPayload {
  readonly conversationId: string
  readonly title: string
}

export interface ChatHistoryActionPayload {
  readonly action: HistoryMenuItem
  readonly conversation: ChatConversationInfo
  readonly defaultPrevented: boolean
  preventDefault: () => void
}

export interface ChatPromptClickPayload {
  readonly event: MouseEvent
  readonly item: PromptProps
}

export interface ChatModelSelectPayload {
  readonly modelId: string | null
}

export interface ChatModelFeatureValueChangePayload {
  modelId: string
  featureKey: string
  previous: ModelSelectorFeatureValue | undefined
  next: ModelSelectorFeatureValue
  featureValues: ModelSelectorFeatureValues
}

export interface SenderDragPayload {
  readonly event: DragEvent
  readonly target: HTMLElement
}

export interface ChatMcpAddServerPayload {
  readonly serverId: string
}

export interface ChatMcpCreateServerPayload {
  readonly source: McpExtensionFormMode
  readonly config: McpExtensionFormValue
  readonly serverId?: string
}

export interface ChatMcpRemoveServerPayload {
  readonly serverId: string
}

export interface ChatMcpServerEnabledChangePayload {
  readonly serverId: string
  readonly enabled: boolean
}

export interface ChatMcpToolEnabledChangePayload {
  readonly serverId: string
  readonly toolId: string
  readonly enabled: boolean
}

export type ChatBubbleStateChangePayload = {
  readonly key: string
  readonly value: unknown
  readonly messageIndex: number
  readonly contentIndex: number
}

export type ChatBubbleEventPayload = {
  readonly name: string
  readonly payload?: unknown
  readonly messageIndex: number
  readonly contentIndex: number
}

export interface ChatBubbleMessageActionPayload {
  readonly conversationId?: string | null
  readonly messageId?: string
  readonly message: ChatMessageItem
  readonly text?: string
  readonly complete?: (accepted: boolean) => void
}

export interface ChatUIEmits {
  'update:floating-state': [value: LayoutFloatingState]
  'floating-drag-start': [detail: LayoutFloatingDragDetail]
  'floating-drag': [detail: LayoutFloatingDragDetail]
  'floating-drag-end': [detail: LayoutFloatingDragDetail]
  'floating-resize-start': [detail: LayoutFloatingResizeDetail]
  'floating-resize': [detail: LayoutFloatingResizeDetail]
  'floating-resize-end': [detail: LayoutFloatingResizeDetail]
  'update:inputValue': [value: string]
  submit: [payload: ChatSendPayload]
  cancel: []
  clear: []
  'create-conversation': []
  'switch-conversation': [payload: ChatSwitchConversationPayload]
  'rename-conversation': [payload: ChatRenameConversationPayload]
  'history-action': [payload: ChatHistoryActionPayload]
  'prompt-click': [payload: ChatPromptClickPayload]
  'bubble-state-change': [payload: ChatBubbleStateChangePayload]
  'bubble-event': [payload: ChatBubbleEventPayload]
  'edit-message': [payload: ChatBubbleMessageActionPayload]
  'regenerate-message': [payload: ChatBubbleMessageActionPayload]
  'bubble-action-error': [payload: { readonly actionId: string; readonly messageId?: string; readonly error: unknown }]
  'model-select': [payload: ChatModelSelectPayload]
  'model-feature-value-change': [payload: ChatModelFeatureValueChangePayload]
  'sender-drag-enter': [payload: SenderDragPayload]
  'sender-drag-over': [payload: SenderDragPayload]
  'sender-drag-leave': [payload: SenderDragPayload]
  'sender-drop': [payload: SenderDragPayload]
  'sender-paste': [event: ClipboardEvent]
  'mcp-add-server': [payload: ChatMcpAddServerPayload]
  'mcp-create-server': [payload: ChatMcpCreateServerPayload]
  'mcp-remove-server': [payload: ChatMcpRemoveServerPayload]
  'mcp-server-enabled-change': [payload: ChatMcpServerEnabledChangePayload]
  'mcp-tool-enabled-change': [payload: ChatMcpToolEnabledChangePayload]
  'extension-action': [payload: ExtensionManagerActionEvent]
  'extension-name-click': [payload: ExtensionManagerNameClickEvent]
  'extension-tab-change': [payload: ExtensionManagerTabChangeEvent]
  'left-aside-open-change': [payload: ChatAsideOpenChangePayload]
  'right-aside-open-change': [payload: ChatAsideOpenChangePayload]
  'update:right-aside-open': [value: boolean]
  'update:active-right-aside-panel-id': [value: ChatRightAsidePanelId | undefined]
}

export interface ChatEmits {
  'model-feature-value-change': [payload: ChatModelFeatureValueChangePayload]
  'update:floating-state': [value: LayoutFloatingState]
  'floating-drag-start': [detail: LayoutFloatingDragDetail]
  'floating-drag': [detail: LayoutFloatingDragDetail]
  'floating-drag-end': [detail: LayoutFloatingDragDetail]
  'floating-resize-start': [detail: LayoutFloatingResizeDetail]
  'floating-resize': [detail: LayoutFloatingResizeDetail]
  'floating-resize-end': [detail: LayoutFloatingResizeDetail]
  'runtime-action-error': [payload: ChatRuntimeActionErrorPayload]
  'edit-message': ChatUIEmits['edit-message']
  'regenerate-message': ChatUIEmits['regenerate-message']
  'bubble-action-error': ChatUIEmits['bubble-action-error']
  'history-action': [payload: ChatHistoryActionPayload]
  'mcp-create-server': [payload: ChatMcpCreateServerPayload]
  'extension-action': [payload: ExtensionManagerActionEvent]
  'extension-name-click': [payload: ExtensionManagerNameClickEvent]
  'extension-tab-change': [payload: ExtensionManagerTabChangeEvent]
  'prompt-click': [payload: ChatPromptClickPayload]
  'bubble-state-change': [payload: ChatBubbleStateChangePayload]
  'bubble-event': [payload: ChatBubbleEventPayload]
  'sender-drag-enter': [payload: SenderDragPayload]
  'sender-drag-over': [payload: SenderDragPayload]
  'sender-drag-leave': [payload: SenderDragPayload]
  'sender-drop': [payload: SenderDragPayload]
  'sender-paste': [event: ClipboardEvent]
  'left-aside-open-change': [payload: ChatAsideOpenChangePayload]
  'right-aside-open-change': [payload: ChatAsideOpenChangePayload]
  'update:right-aside-open': [value: boolean]
  'update:active-right-aside-panel-id': [value: ChatRightAsidePanelId | undefined]
}
