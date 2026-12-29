---
component: Sender Actions
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot'
decisions: [DEC-0004]
---

# Sender Actions Specification

## 1. Scope & Non-goals

记录 [Sender](../sender/SPEC.md) 的七个 Vue 动作。七个组件均有根入口原名及 Tr 别名。动作产物入口另有 useSpeechHandler 和 WebSpeechHandler。

## 2. Data Model & Public Contract

| ID    | 组件及依赖                                        | 前提、操作、结果及证据                                                                                                                                                                                           |
| ----- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SA-01 | ActionButton，无上下文                            | Tab 获焦，Space 触发一次 click，禁用时跳过焦点。icon 插槽优先，支持 active、normal、small、自定义尺寸及 tooltip。见 action-button.e2e、SenderActions。                                                           |
| SA-02 | SubmitButton，读取可提交、loading、配置与停止文案 | 有附件可提交，超限阻止提交，loading 触发 cancel。显式禁用提交优先于 loading。见 submit-button.e2e、SenderCore。                                                                                                  |
| SA-03 | ClearButton，读取正文、clearable、loading 与配置  | 有正文且允许清空时可见。点击先发空字符串更新，再发 clear，焦点回编辑器。禁用 clear、关闭 clearable 或 loading 时隐藏。见 clear-button.e2e、SenderCore、SenderActions。                                           |
| SA-04 | WordCounter，读取计数、上限与溢出                 | showWordLimit 启用且配置上限时显示计数。组合字符和 emoji 按 grapheme 计数，超限保留正文并阻止提交，删除后恢复。见 word-counter.e2e、SenderActions。                                                              |
| SA-05 | DefaultActionButtons，组合清空与提交              | 单行和多行的空白、正文、loading 均可使用 prepend。默认动作在空白时隐藏，有正文时可清空或发送，loading 时显示停止。附件和 alwaysShowSubmit 也可使发送入口显示。见 default-action-buttons.e2e、SenderSlots。       |
| SA-06 | UploadButton，合并自身及 Sender disabled          | accept 默认 *，multiple 与 reset 默认 true。取消或空选择不发 select。有效选择发 File[]。超 maxCount 发 Error，超 maxSize（MB）发 Error 与超限 File[]。宿主管理列表。见 upload-button.e2e、SenderActionChildren。 |
| SA-07 | VoiceButton，使用 Sender 编辑器和禁用状态         | 支持时显示，点击开始或停止，隐藏时调用 start 仍发 speech-error。错误结束录制并保留草稿，新会话可接收转写。见 voice-button.e2e、SenderVoiceRecognition、SenderActionChildren。                                    |

## 3. DOM & ARIA Contract

ActionButton、ClearButton、UploadButton 和 VoiceButton 使用原生按钮。图标按钮的名称由宿主提供。VoiceButton 有多个根节点，可用具名区域定位。WordCounter 显示当前值及上限，并有独立超限视觉状态。

## 4. Interaction, Keyboard & IME

语言优先显式非空 lang、根 HTML 非空 lang、navigator.language。原生同一索引的 final 仅发一次，不同索引的同文 final 分开发出。interim 是可修订或撤回的全量预览。原生 stop 后可接收 final 直至 end。

## 5. Slots & Contextual Renderers

ActionButton 支持 icon，DefaultActionButtons 支持 prepend。VoiceButton 的 icon 暴露录制状态，recording-overlay 暴露录制状态和 stop。Sender 的 actions-inline 追加到默认动作之前，footer-right 在多行底部右侧追加。完整替换插槽 content 的作用域仅覆盖编辑视图，内置操作区仍随布局渲染。当前 Vue 入口没有完整替换默认动作组的插槽。

## 6. Invariants & Edge Cases

- Core 根入口和 `@opentiny/tiny-robot-core/sender` 子入口公开动作纯规则。`getSenderSubmitButtonState` 根据 `submitDisabled`、`canSubmit` 和 `loading` 派生禁用及点击动作。显式禁用优先，加载态允许停止，即使 Sender 自身禁用。
- `getSenderClearButtonState` 根据 `clearable`、编辑器有效内容、`loading` 和 `clearDisabled` 派生禁用及显隐。只有附件时隐藏按钮。SA-03 的清空事件和模型同步采用已有 Vue 行为。
- `getSenderDefaultActionsState` 根据有效内容、加载、`alwaysShowSubmit`、prepend 是否存在和清空按钮是否可见，派生发送入口、内层动作组和外层容器显隐。Vue 提供插槽存在状态。
- `shouldShowSenderWordCounter` 根据 `showWordLimit` 和 `maxLength !== undefined` 派生独立 WordCounter 显隐，包含上限为 `0` 的情况。计数和超限状态来自 Sender Context。内置布局按上限的真值决定是否挂载 WordCounter。
- 迁移前 Vue 的拒绝回写行为由 SenderActions CT 记录。宿主值保留「保留稿」，编辑区清空并获焦，宿主依次收到一次空字符串更新和一次 clear。三框架在拒绝回写时的编辑区行为留待迁移契约确定。
- autoInsert 默认 true。默认插入保留草稿，自定义处理器的非空片段带尾随空格。autoReplace=true 在会话开始时取值，首个非空 final 覆盖全文，后续 final 按本轮累计文本写回。空 final 和 interim 不写回。autoInsert=false 只发事件。
- 录音会话中编辑区文档被其他操作修改后，本轮后续 final 在插入和替换模式下均不再自动写入，仍发出 speech-final。新会话重新记录编辑区文档。见 SenderVoiceRecognition CT。
- 语音处理器与回调按实例归属。新会话和错误清空累计文本，卸载清理延迟任务、原生监听和活跃录制。宿主管理自定义处理器的外部资源。
- 原生 WebSpeechHandler 被外部 dispose 后，当前 Hook 恢复空闲并取消排队重启，可再次显式启动。旧会话回调和旧 Hook 卸载不能影响后继会话。见 SenderVoiceRecognition CT。

## 7. Verification & References

SA-01 至 SA-07 由同名共享 E2E 和上表 Vue CT 验收。语言优先级、增量、停止后 final、错误恢复、卸载、替换和 autoInsert=false 复用 #595 的 SenderVoiceRecognition。VIS-04 对应 sender/action-states 桌面亮暗场景。

Core `sender` 单测覆盖 SA-02 至 SA-05 的派生规则。`SenderActions` CT 验证 Sender 禁用时仍能停止、显式禁用提交动作时无法停止。共享 Vue E2E 验证显隐、禁用与事件交付，应用 `basic-submit`、`ime-submit`、`attachments-submit` 覆盖提交路径。

`SenderActions` CT 验证 `maxLength=0` 时内置字数统计隐藏、独立 WordCounter 显示 `n/0`，`Infinity` 时两者均显示，且两种配置都允许提交正文。
