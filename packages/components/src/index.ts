import './styles/root.css'
import './styles/components/index.css'

import type { App } from 'vue'
import Attachments from './attachments'
import { AskUserOptions, Bubble, BubbleList, BubbleProvider } from './bubble'
import ConfigProvider from './config-provider'
import { provideTinyRobotConfigOnApp } from './config-provider/plugin'
import type { TinyRobotConfigOptions } from './config-provider/index.type'
import Container from './container'
import Anchor from './anchor'
import DragOverlay from './drag-overlay'
import DropdownMenu from './dropdown-menu'
import Feedback from './feedback'
import History from './history'
import IconButton from './icon-button'
import { Layout, LayoutAsideToggle, LayoutProxyScrollbar } from './layout'
import ModelSelector from './model-selector'
import { Prompt, Prompts } from './prompts'
import Sender from './sender'
import SuggestionPills, { SuggestionPillButton } from './suggestion-pills'
import SuggestionPopover from './suggestion-popover'
import ThemeProvider from './theme-provider'
import Welcome from './welcome'
import McpServerPicker from './mcp-server-picker'
import McpAddForm from './mcp-add-form'
import ExtensionManager, { ExtensionCard, ExtensionCardGrid } from './extension-manager'
import McpExtensionForm from './mcp-extension-form'
import McpExtensionDetail from './mcp-extension-detail'
import SkillImportForm from './skill-import-form'
import SkillExtensionDetail from './skill-extension-detail'
import {
  ActionButton,
  SubmitButton,
  ClearButton,
  UploadButton,
  VoiceButton,
  WordCounter,
  DefaultActionButtons,
} from './sender-actions'

export * from './mcp'

// ============================================
// 组件类型导出
// ============================================
export * from './attachments/index.type'
export * from './bubble/index.type'
export * from './config-provider/index.type'
export * from './container/index.type'
export * from './anchor/index.type'
export * from './drag-overlay/index.type'
export * from './dropdown-menu/index.type'
export * from './feedback/index.type'
export * from './history/index.type'
export * from './icon-button/index.type'
export * from './layout/index.type'
export * from './model-selector/index.type'
export {
  normalizeModelFields,
  resolveModelFeatureValues,
  pickModelFeatureValues,
  canSetModelFieldValue,
  isModelFieldValue,
} from './model-selector/featureFields'
export * from './prompts/index.type'
export * from './sender/index.type'
export * from './sender-actions/index.type'
export * from './suggestion-pills/index.type'
export * from './suggestion-popover/index.type'
export * from './theme-provider/index.type'
export * from './welcome/index.type'
export * from './mcp-server-picker/index.type'
export * from './mcp-add-form/index.type'
export * from './mcp-extension-form/index.type'
export * from './mcp-extension-detail/index.type'
export * from './mcp-extension-storage/index.type'
export * from './skill-import-form/index.type'
export * from './skill-extension-detail/index.type'
export * from './extension-manager/public.type'

export { useSenderContentRegistration } from './shared/composables/useSenderContentRegistration'
export type { SenderContentRegister } from './shared/composables/useSenderContentRegistration'
export {
  BubbleRendererMatchPriority,
  BubbleRenderers,
  getBubbleMessageGroups,
  useBubbleBoxRenderer,
  useBubbleContentRenderer,
  useBubbleErrorRenderer,
  useBubbleEventFn,
  useBubbleStateChangeFn,
  useAskUser,
  useMessageContent,
  useOmitMessageFields,
  useToolCall,
} from './bubble'
export { useTheme } from './theme-provider/useTheme'
export {
  LOCALE_CONTEXT_KEY,
  composeLocalePacks,
  createI18nStore,
  createTinyRobotConfig,
  deriveLocaleView,
  loadAndActivateLocale,
  useLocale,
} from './config-provider'
export { useSenderContext } from './sender'
export { vDropzone } from './drag-overlay/directives/vDropzone'
export { useAutoScroll, useTouchDevice } from './shared/composables'
export { createMcpExtensionStorage, createMemoryMcpExtensionStorage } from './mcp-extension-storage'
export type { LegacyUseAutoScrollOptions, UseAutoScrollOptions, UseAutoScrollReturn } from './shared/composables'
const components = [
  AskUserOptions,
  Attachments,
  Bubble,
  BubbleList,
  BubbleProvider,
  ConfigProvider,
  Container,
  Anchor,
  DragOverlay,
  DropdownMenu,
  Feedback,
  History,
  IconButton,
  Layout,
  LayoutProxyScrollbar,
  LayoutAsideToggle,
  ModelSelector,
  Prompt,
  Prompts,
  Sender,
  SuggestionPills,
  SuggestionPillButton,
  SuggestionPopover,
  ThemeProvider,
  Welcome,
  McpServerPicker,
  McpAddForm,
  McpExtensionForm,
  McpExtensionDetail,
  SkillImportForm,
  SkillExtensionDetail,
  ExtensionManager,
  ExtensionCard,
  ExtensionCardGrid,
]

export default {
  install<T>(app: App<T>, options?: TinyRobotConfigOptions) {
    components.forEach((component) => {
      const rawName = component?.name
      if (!rawName) return
      const name = rawName.replace(/^Tiny/, '').replace(/^Tr/, '')
      app.component(`Tr${name}`, component)
    })
    app.component('TrActionButton', ActionButton)
    app.component('TrSubmitButton', SubmitButton)
    app.component('TrClearButton', ClearButton)
    app.component('TrUploadButton', UploadButton)
    app.component('TrVoiceButton', VoiceButton)
    app.component('TrWordCounter', WordCounter)
    app.component('TrDefaultActionButtons', DefaultActionButtons)
    if (options) {
      provideTinyRobotConfigOnApp(app, options)
    }
  },
}

export {
  Attachments,
  Attachments as TrAttachments,
  AskUserOptions,
  AskUserOptions as TrAskUserOptions,
  Bubble,
  Bubble as TrBubble,
  BubbleList,
  BubbleList as TrBubbleList,
  BubbleProvider,
  BubbleProvider as TrBubbleProvider,
  ConfigProvider,
  ConfigProvider as TrConfigProvider,
  Container,
  Container as TrContainer,
  Anchor,
  Anchor as TrAnchor,
  DragOverlay,
  DragOverlay as TrDragOverlay,
  DropdownMenu,
  DropdownMenu as TrDropdownMenu,
  Feedback,
  Feedback as TrFeedback,
  History,
  History as TrHistory,
  IconButton,
  IconButton as TrIconButton,
  Layout,
  Layout as TrLayout,
  LayoutProxyScrollbar,
  LayoutProxyScrollbar as TrLayoutProxyScrollbar,
  LayoutAsideToggle,
  LayoutAsideToggle as TrLayoutAsideToggle,
  ModelSelector,
  ModelSelector as TrModelSelector,
  Prompt,
  Prompt as TrPrompt,
  Prompts,
  Prompts as TrPrompts,
  Sender,
  Sender as TrSender,
  SuggestionPillButton,
  SuggestionPillButton as TrSuggestionPillButton,
  SuggestionPills,
  SuggestionPills as TrSuggestionPills,
  SuggestionPopover,
  SuggestionPopover as TrSuggestionPopover,
  ThemeProvider,
  ThemeProvider as TrThemeProvider,
  Welcome,
  Welcome as TrWelcome,
  McpServerPicker,
  McpServerPicker as TrMcpServerPicker,
  McpAddForm,
  McpAddForm as TrMcpAddForm,
  McpExtensionForm,
  McpExtensionForm as TrMcpExtensionForm,
  McpExtensionDetail,
  McpExtensionDetail as TrMcpExtensionDetail,
  SkillImportForm,
  SkillImportForm as TrSkillImportForm,
  SkillExtensionDetail,
  SkillExtensionDetail as TrSkillExtensionDetail,
  ExtensionManager,
  ExtensionManager as TrExtensionManager,
  ExtensionCard,
  ExtensionCard as TrExtensionCard,
  ExtensionCardGrid,
  ExtensionCardGrid as TrExtensionCardGrid,
  ActionButton,
  ActionButton as TrActionButton,
  SubmitButton,
  SubmitButton as TrSubmitButton,
  ClearButton,
  ClearButton as TrClearButton,
  UploadButton,
  UploadButton as TrUploadButton,
  VoiceButton,
  VoiceButton as TrVoiceButton,
  WordCounter,
  WordCounter as TrWordCounter,
  DefaultActionButtons,
  DefaultActionButtons as TrDefaultActionButtons,
}
