---
component: Sender
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot'
decisions: [DEC-0004, DEC-0006]
---

# Sender Specification

## 1. Scope & Non-goals

记录 Vue 新版 Sender 的迁移前契约。动作见 [Sender Actions](../sender-actions/SPEC.md)，附件见 [Attachments](../attachments/SPEC.md)。基线包含 #595 语音修复和 #604 SenderCompat 移除，范围依据 [DEC-0006](../../../../engineering/decisions/0006-remove-sender-compat-from-vue-baseline.md)。

## 2. Data Model & Public Contract

- 根入口导出同一组件 Sender、TrSender 及 useSenderContext。Sender 暴露静态 Mention、Suggestion、Template 和便捷函数 mention、suggestion、template。
- modelValue 优先于 defaultValue，包括显式空字符串。defaultValue 仅参与初始化。valueFormat 默认使用 text，将换行归一为 LF 并按段落保留，显式传入 html 时按 HTML 解析。编辑变更依次发出 update:modelValue、input，外部值同步不回发相同文本。组合态的外部回写等待组合结束。
- 迁移前 Vue 中，父级拒绝普通输入回写且 modelValue 保持原值时，编辑区保留新输入，提交读取编辑区当前内容。见 SenderActions CT。拒绝回写的迁移契约待确认。
- 默认 single、normal、enter、enterkeyhint=send、占位文本「请输入内容...」、autoSize 为 1–5 行。默认无字数限制，clearable、showWordLimit、alwaysShowSubmit 和 hasExternalContent 默认关闭。stopText 省略时为图标停止态。
- submit(text, structuredData?, extra?) 不清空正文。无外部载荷时实际发两个参数，有载荷时第三参数为 { externalPayloads: [{ source, payload }] }，payload 为 unknown。附件项的 source 为 attachments，payload 为附件数组。空白且无外部内容、超限、禁用、加载或禁用提交时不提交。
- 旧用法 hasExternalContent 仅影响可提交状态。真实载荷由子组件通过 useSenderContentRegistration 注册，函数返回注销回调。见 SenderExternalContent。
- 实例公开 submit、clear、cancel、focus、blur、setContent、getContent 和 editor。有正文时 clear 清空编辑器并发出空值更新，请求聚焦后发出 clear，编辑器最终获焦。桌面 Chromium 中实际聚焦通过 requestAnimationFrame 延后完成，宿主 clear 回调执行时焦点仍可能位于清空按钮。cancel 由宿主处理 loading 和草稿。

## 3. DOM & ARIA Contract

编辑入口为 contenteditable，并设置 enterkeyhint。默认提交与停止使用无原生按钮语义的点击容器。附件移除为原生按钮。自定义动作由宿主提供名称。

## 4. Interaction, Keyboard & IME

enter、ctrlEnter、shiftEnter 选择提交键。编辑器处于组合态、事件的 isComposing 为 true 或 keyCode 为 229 时，跳过编辑器快捷键并保留输入法原生行为。组合结束后，下一次合法提交读取当前文档。快捷键与换行矩阵见 SenderKeyboard。浮层打开时，选项交互优先于普通提交。

组合期间延迟应用外部值，结束后等待最终输入及父组件回写，只应用最新值（含空串）。外部同步静默执行，等值回写保留选区，再次组合延迟尚未应用的同步。同轮回写空串时保留剩余 Mention，宿主将模型主动更新为空串或 undefined 时清空编辑器。

## 5. Slots & Contextual Renderers

Vue header、prefix 为静态插槽，input-prefix 在单行和多行模式下均可用，切换模式时保留插槽实例。content 提供 editor 并可替换编辑视图。actions-inline 在单行和多行操作区可用，footer 与 footer-right 仅用于多行。动作作用域提供 editor、disabled、loading、hasContent 和 insert、append、replace、focus、blur。

## 6. Invariants & Edge Cases

编辑器、附件注册和浮层按实例隔离。卸载清理编辑器、待同步状态和打开的浮层。重挂读入最新宿主值。结构化提交按文档顺序返回节点，mention 返回标签与关联值，模板 select 返回选中 value。提交节点不附带内部 ID。

Vue 从编辑器读取正文和 Mention 状态，再调用 Core 纯规则。普通文本段落以单换行分隔。Context 保持响应式，鼠标、程序化提交和键盘提交在调用时重新读取文档并校验资格。Core 从同一文档读取正文和有序结构化数据，并合并相邻文本。启用模板时，序列化清除用于补位的 U+200B。普通文本和仅启用 Mention 时保留用户输入的 U+200B。Vue 组装外部载荷。

提交资格检查在禁用或加载时跳过编辑器读取，有非空白正文时跳过 Mention 遍历，仅在启用长度限制时统计字数。

- `hasSenderEditorContent` 根据正文 trim 后非空或存在 Mention 返回有效性。`hasSenderContent` 合并编辑器、注册内容及 `hasExternalContent` 状态。
- `countGraphemes` 对提取后的原始文本计数，保留其中的空格和换行，优先使用 `Intl.Segmenter`，缺失时使用 `unicode-segmenter`。Mention 标签不在计数输入中。
- `isSenderOverLimit` 在上限为真值且计数 `>` 上限时返回 true。`canSubmitSender` 要求存在有效内容，Sender 未禁用、未加载、提交动作未禁用，且上限为假值或计数 `<=` 上限。`undefined` 和 `0` 不限制提交，`Infinity` 允许任意有限计数。
- 这些函数通过 `@opentiny/tiny-robot-core` 和 `@opentiny/tiny-robot-core/sender` 公开。

基础扩展工厂、IME 判定及纯文本粘贴处理通过 `@opentiny/tiny-robot-core/sender/editor` 提供 ESM、CJS 及对应声明。根入口和 `/sender` 可在无 DOM 或 Tiptap 的环境消费。Vue 负责实例生命周期、响应式占位符及模型同步，用户扩展追加在基础扩展之后。

存在非空纯文本时优先使用纯文本，CRLF 和 CR 归一为 LF。单行模式用空格替换换行，多行模式保留首尾及连续空段落。模板块内保留文本换行及节点身份。多行粘贴独立于前序输入撤销，保留撤销和重做的选区语义。读取、复制、模型回写和普通文本提交均以一个 LF 分隔段落。

独立使用 Core 模板扩展时，同一字段内的多行纯文本粘贴也保留字段及其 ID。带模板结构的富文本粘贴继续交由编辑器解析。

Mention、Suggestion 和 Template 的编辑逻辑与每个 Editor 的插件状态由 Core 的 `@opentiny/tiny-robot-core/sender/editor` 提供。Vue 保留 NodeView、候选浮层和响应式配置。普通数组模板由宿主显式调用 `editor.commands.setTemplateData(items)`，Vue Ref 模板自动同步。模板 block 和 select 的零宽补位事务保留 `TEMPLATE_ZERO_WIDTH_REPAIR` metadata。

紧贴 Mention 尾随空格按 Backspace 时先删除空格，紧贴 Mention 按 Backspace 时恢复触发字符。

按 ID 删除 Mention 时在一次撤销操作中移除全部匹配节点，保留其余正文、节点和段落。Mention 只能在允许插入该节点的连续文本中触发，查询和替换均在模板字段或其他内联节点处停止。

启用 Template 后，普通文本删除仍由编辑器处理。在 Select 边界由插件删除相邻文本时，每次删除一个完整字素。禁用 Sender 时关闭本实例的 Select 浮层并取消其键盘接管，禁用期间禁止通过浮层写值。

提交正文使用 schema 文本序列化，包含自定义节点的 `renderText` 输出。启用结构化扩展时，提交正文保留序列化后的空字符串。仅启用 Mention 时，正文裁除首尾横向空白并保留段落换行，结构化数据保留原始文本。

提交根据编辑器 schema 识别模板节点。独立注册的 `BaseTemplateBlock` 和 `BaseTemplateSelect` 与聚合 Template 一样参与正文清理和有序结构化序列化。

每个 Editor 同时打开一个模板 select 下拉。节点通过事务映射后的位置区分，文档 ID 重复或缺省时同样适用。删除打开的节点会关闭下拉并释放按键。

## 7. Verification & References

| ID    | 前提、操作与结果                                               | 证据                                                                                                          |
| ----- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| SE-01 | 组合输入「你好」，组合态 Enter 保留正文，普通 Enter 仅提交一次 | sender.e2e、应用 ime-submit smoke、SenderKeyboard、SenderModelSync                                            |
| SE-02 | 宿主加载后停止，解除加载后按原文提交                           | sender.e2e、SenderCore、SenderActions、basic-submit                                                           |
| SE-03 | A 挂载附件后空正文提交，B 无附件载荷，移除后 A 不可空提交      | sender.e2e、SenderExternalContent、attachments-submit                                                         |
| SE-04 | A 打开提及浮层后卸载，B 保留并提交原稿，重挂 A 使用最新宿主值  | sender.e2e、SenderIsolation、SenderTemplateSelect、FloatingSenderOverlay、smoke/navigation                    |
| SE-05 | 单行与多行插槽状态、编辑命令、真实提及与模板选项产生有序回执   | sender.e2e、SenderSlots、SenderLayoutRegression、SenderMentionTemplate、SenderTemplateBlock、SenderSuggestion |
| SE-06 | 组合中写入外部值，结束后静默同步，普通 Enter 仅提交一次        | sender.e2e、SenderModelSync、sender-editor 单测                                                               |
| SE-07 | 多行粘贴保留空段，切换单行后原稿仍可提交，新粘贴使用空格       | sender.e2e、SenderEditor、sender-editor 单测                                                                  |

Core `sender` 单测验证内容、长度、提交资格及原生和回退分段。`SenderCore` CT 验证设置内容后立即提交的三种资格变化。共享 Vue `sender.e2e` 与应用 `basic-submit`、`ime-submit`、`attachments-submit` 验收提交及载荷。
