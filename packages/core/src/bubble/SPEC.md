---
component: Bubble
status: Active
packages:
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-core'
decisions: [DEC-0001, DEC-0004]
---

# Bubble 气泡与消息列表

## 1. 范围

本文规定 Core 的消息分组、身份、内容解析、渲染匹配与事件规则，以及 Vue 的气泡、消息列表和内置渲染器如何展示消息、传递交互和保持阅读位置。应用负责消息持久化、流式请求和工具执行。Vue 公开类型见 [index.type.ts](../../../components/src/bubble/index.type.ts)。

## 2. 数据与公开契约

- 从 `@opentiny/tiny-robot` 导入 `Bubble`、`BubbleList` 和 `BubbleProvider`，各组件都支持 `Tr` 前缀别名和 `install`。根入口还提供 `BubbleRenderers`、`BubbleRendererMatchPriority`、`getBubbleMessageGroups`、`useAutoScroll` 和[渲染器组合式函数](../../../components/src/bubble/index.ts)。
- 消息由应用传入。空正文仍可显示加载、思考、工具或错误。同组的不同消息分别显示加载状态。加载结束后按当前消息重新匹配。
- `single` 共用一个内容框。`split` 仅对单条消息的非空数组逐项分框。启用 `errorRenderer` 时读取当前消息的错误状态。只要 `state.error` 既非 `undefined` 也非 `null`，就会在对应消息的全部内容之后显示一次错误，正文为空时也生效。未配置时不显示错误。
- 渲染器事件先以 `bubble-event` 原样透传并附加索引。`state:update` 的 payload 为对象、含字符串 `key` 和 `value` 字段时，再发出 `state-change`，即使值为 `undefined`。两类事件均保留 `contentIndex`，单气泡的 `messageIndex` 为 0，列表映射到原消息数组。缺失对应索引时不派发到其他消息。应用决定是否把变更写回 `message.state`。

### 2.1 消息分组与身份

从 `@opentiny/tiny-robot-core` 或其 `/bubble` 入口使用以下纯函数。分组保留原消息对象与业务字段，消息与分组的渲染标识独立于事件索引。

- `getBubbleMessageGroups` 默认采用 `divider`，每条分隔角色（默认 `user`）消息独立成组，其余相邻消息合并。`consecutive` 合并连续同角色的消息，也合并连续的隐藏角色。两种策略均按 `roleConfigs` 隔离隐藏与可见消息。缺失角色按空字符串分组，展示层再应用 `fallbackRole`。空列表返回空分组。自定义策略接收原消息数组和分隔角色，按返回顺序展示。
- `resolveBubbleMessageIndex` 通过组的 `messageIndexes` 将局部索引映射回原数组，允许非连续和逆序映射。缺失时返回 `undefined`，不使用已弃用的 `startIndex` 推算。
- `createBubbleMessageKeyResolver` 优先使用非空 `renderKey`，其次使用非空 `id`，两类标识互相独立。选择后的标识缺失或重复时按位置渲染。组内消息复用以当前组判断唯一性，分组复用以本轮所有分组中的消息判断唯一性。
- `reconcileBubbleMessageGroups` 按新分组和组内消息的顺序，复用首个尚未被使用的旧分组标识。只要有可识别的成员保留，替换组首消息仍可复用原组。没有可复用标识时，有唯一成员的组取得新的字符串标识，其余组使用数字位置。
- 每个列表实例只复用上一次实际渲染的分组历史。计算产生新历史，不改写旧历史。Vue 在 `Suspense` 等待期间已创建的分组也参与复用。此时重排可唯一识别的分组，插槽已恢复的本地草稿仍跟随原组。列表卸载后释放历史。
- 内容项按 `contentIndex` 定位，索引改变时不保证保留未回写的本地输入。

### 2.2 内容解析与展示

- Bubble 和 BubbleList 按当前 `contentResolver` 返回的字符串、内容项数组或 `undefined` 展示消息。自定义解析器完全决定内容。字符串转成一项文本，缺失内容和空数组保留一个渲染位置。分框和页脚索引按解析结果计算。
- 默认解析器保留原正文。若正文中没有合法问题卡，则按调用顺序追加参数合法、状态为 `awaiting-approval` 的 `ask_user` 卡。若 `state.askUserRuntime.toolCallId` 是字符串，只补对应调用。非空字符串正文排在卡片之前。补卡的交互 ID 取调用 ID。
- 问题和选项使用 [Kit 参数协议](../../../kit/src/message/tools/askUser.ts)。问题 ID 必须直接符合协议格式且唯一，选项标签去除首尾空白后必须唯一。显式卡片可以省略交互 ID，默认按消息 ID 和内容索引生成。同一解析结果中交互 ID 冲突时，内置 AskUser 匹配失败。
- Tools 在解析结果含合法卡片时略过参数合法的 `ask_user` 调用。其余工具保留原始调用索引，格式错误的调用仍可查看。若首项是补出的卡片，Tools 在递归正文之外呈现该卡片，卡片的属性不重复传给工具列表。

## 3. DOM 与可访问性

气泡根的 `data-role`、`data-placement` 表示角色和对齐方向，内容框另外标注 `data-shape`。`data-box-type` 区分普通框和图片框，`data-type` 标识内置内容。图片使用内容项的 `text` 作为 `alt`。内置错误使用 `alert`。Markdown 代码块为可聚焦的 `Code block` 区域。列表根节点承担滚动和内边距，内容增高不能扩大限定高度的滚动视口。

## 4. 交互与键盘

- 思考详情默认展开，工具详情默认收起。用户切换时本地更新并发出状态，外部更新 `state.open` 或 `state.toolCall[id].open` 后同步。思考结束保留详情和最终回答。
- 仅等待审批的工具提供允许、拒绝按钮，键盘可激活。事件 `tool-call:resume` 和 `tool-call:reject` 携带 `toolCallId`。同一工具调用的状态文案和参数详情随外部状态与流式参数更新。
- 同一列表或共享存储范围内，`tool` 消息的结果按 `tool_call_id` 关联，消息到达顺序不决定归属。工具结果不单独显示为正文。
- AskUser 的草稿保存在问题卡内。同一消息中的问题卡使用不同的交互 ID，不同消息可复用交互 ID。提交事件携带当前消息索引。
- 以下两种情况保留草稿，前提是 AskUser 持续挂载，问题内容、外部答案和分组结构保持不变。
  - 消息 ID 稳定且唯一，消息在组内重排或随整个分组移动。
  - Chat 在同一会话中替换消息对象，仅将临时消息 ID 改为服务端 ID。消息的 `renderKey` 稳定且唯一，问题卡的显式交互 ID 保持不变。
- 仅修改卡片标题 `heading` 时保留草稿。修改问题文案 `questions[].question` 或改变外部答案时，草稿会按外部答案重新初始化。拆分或合并分组、切换到 Loading 等其他渲染器可能使表单重新挂载，未回写的草稿可能丢失。
- AskUser 的进度按钮支持 Enter 和空格键切换，锁定后禁止跳转。输入法组合中的 Enter 不提交。提交时发出 `state:update` 和 `ask-user:submit`，应用写回提交状态后显示答案。未写回时保留可编辑草稿。
- Tab 可进入 Markdown 代码块并用方向键横滚。复制气泡内的选区时，连续换行合并为一个换行。

## 5. 插槽与上下文渲染器

- `prefix`、`suffix`、`after` 和 `content-footer` 接收 `messages`、`role`。逐项分框时 footer 还接收 `contentIndex`，列表插槽另有 `messageIndexes`。
- Box 和 Content 按 `priority` 升序选择首个匹配项。未设置或为 `NaN` 时按 0 处理，`-Infinity` 和 `Infinity` 分别排在最前和最后。同优先级时自定义规则先于内置规则，各自保留声明顺序。匹配项属性覆盖 Provider 同名属性，内容组件的 `message` 和 `contentIndex` 由实际渲染位置决定。未匹配时优先使用气泡级 fallback，其次为当前 Provider 的 fallback，最后为内置默认渲染器。Vue 条件绑定返回 `false` 时继续向下回退。
- Box 匹配单条消息时取得解析后的完整内容，`single` 传第一项和索引 0，`split` 传当前项及其索引。多消息共用框时单项、索引和完整单条内容均为 `undefined`。空数组的 Box 单项为 `undefined`，Content 收到空文本项。两者的 `find` 第四个参数都包含完整解析结果，只有 Box 上下文包含实际分框模式。属性回调只接收前三个参数。自定义渲染器负责自身交互语义，通过公开组合式函数读取内容和发出事件。
- 单框仅在非空数组全为图片时使用图片框，分框按当前项判断。内置内容依次匹配 Loading（-1）、Reasoning 和 Tools（0）、AskUser 和 Image（10）、ToolRole（20），最后回退到 Text。
- Reasoning 和 Tools 仅匹配首项。每层从当前消息副本中分别省略 `reasoning_content` 或 `tool_calls` 再解析和匹配，索引保持不变。自定义渲染器接管首项时，后续项也不会显示思考或工具详情。后续项的 `find` 和 `contentAttributes` 始终接收原消息，保留应用字段和对象身份。
- 每个 Content 在实际挂载的 Provider 作用域内匹配，包括自定义 Box 在插槽外包裹的 Provider。多项加载时仅显示该消息实际命中内置 Loading 的最小索引项，其他自定义内容、各分框页脚和消息错误正常显示。
- 内层 Provider 的匹配规则、回退和错误配置只作用于本层子树，嵌套时沿用外层 store。独立的 Provider 树互不共享。移除内层后，在外层重新挂载的气泡使用外层配置。

Core 的渲染器类型参数由适配层指定。`resolveBubbleBoxRenderer` 和 `resolveBubbleContentRenderer` 对乱序规则也按优先级选择。适配层在配置变化时用 `orderBubbleRendererMatches` 合并并排序自定义与内置规则，所有内容项复用同一份规则。Vue 提供组件引用、响应式配置、插槽、事件派发与注入，并在内容卸载或匹配变化时移除旧的 Loading 索引。Core 仅从当前输入计算结果。

直接调用 Core 的 `resolveBubbleBoxRenderer` 时，数字索引要求恰有一条消息，否则抛出错误。Vue 的 `useBubbleBoxRenderer` 仅在初始化时同步校验此约束。后续用 `matchBubbleBoxRenderer` 按当前消息重新匹配。消息数变为零或多条时仍保留 `split` 模式，单项、索引和完整单条内容均为 `undefined`，未命中时正常回退。恢复单条消息后继续使用原索引。

## 6. 边界与生命周期

- 图片加载失败时停止加载动画并保留原生替代文本。更换地址后可重新加载。Markdown 输出经过清理。
- `autoScroll` 默认关闭。开启时在底部跟随异步增高。用户用滚轮、触摸、键盘或拖动滚动条（包括 LayoutProxyScrollbar）使列表上滚时立即暂停，不受离底距离影响，并中断正在执行的平滑滚动。其他方式的上滚超出 `bottomThreshold` 后暂停。向下滚到距底部 10px 以内时恢复。嵌套区域自行消费的滚动、其他列表的按键以及在滚动条上打开右键菜单不影响跟随；平滑滚动期间，按下原生滚动条或在已到顶的嵌套区域内上滚，即使列表未上滚也会中断并暂停。切换滚动容器时，尚未确认产生位移的输入不影响新容器。开启跟随且末条角色变为 `user` 时主动滚到底部。手动 `scrollToBottom` 即使关闭自动跟随也可使用。
- 卸载后释放滚动监听、观察器、动画帧和复制处理器。操作另一列表或重新挂载时不得受到旧实例影响。

## 7. 验收

浏览器用例在 Chromium 中运行。共享用例消费 Vue 构建产物，输入法组合事件由测试模拟。

| 前提与操作                                           | 可观察结果                                                             | 验收入口                                                                                                                            |
| ---------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 切换分组策略、重排消息、替换组首或拆组               | 索引指向原消息，同一旧分组标识最多复用一次                             | [Core 分组](../../tests/bubble-groups.test.ts)、[Core 身份](../../tests/bubble-identity.test.ts)                                    |
| 自定义解析和匹配、递归渲染、补卡及事件派发           | 上下文、回退、交互目标与事件内容符合契约                               | [Core 渲染](../../tests/bubble-rendering.test.ts)、[问题卡解析](../../tests/bubble-content.test.ts)                                 |
| 从包根消费组件、类型、插槽与辅助函数                 | 兼容签名通过，非法输入被拒绝                                           | [Vue 类型](../../../components/src/bubble/index.type.test.ts)                                                                       |
| 重排消息、切换分框模式和嵌套渲染器                   | 内容、属性、插槽索引和事件归属跟随当前配置                             | [Vue CT](../../../test/component/bubble/)                                                                                           |
| 图片失败后换源，多工具乱序返回，交互后切换主题或卸载 | 图片恢复，结果与操作归属正确，主题生效且无残留交互                     | [渲染器 CT](../../../test/component/bubble/BubbleRenderers.spec.ts)、[独立消费端](../../../test/multi-framework/bubble.e2e.spec.ts) |
| 上滚后图片加载并追加正文，再回到底部                 | 阅读位置稳定，后续流式更新恢复跟随                                     | [应用 E2E](../../../test/src/bubble/scroll.spec.ts)                                                                                 |
| 流式输出期间小幅上滚，再小幅回滚或滚回底部           | 视口不被拉回，滚到距底部 10px 以内才恢复跟随                           | [Vue CT](../../../test/component/bubble/AutoScrollInput.spec.ts)                                                                    |
| 亮暗主题下显示角色、混合消息及交互状态               | 角色对齐、消息分框、代码块及交互控件的布局与对应主题和视口的基线图一致 | [视觉场景](../../../test/visual/scenarios.ts)                                                                                       |
