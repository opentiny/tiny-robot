# 更新日志

TinyRobot 遵循语义化版本规范，每个版本的更新内容如下。

在此页面上，您可以查看最新的更新日志。如需查看完整的变更历史，请访问 [GitHub Release](https://github.com/opentiny/tiny-robot/releases)。

## v1.1.0

`2026-12-11`

### ✨ 新特性

**聊天界面与运行时**

- **Chat 气泡操作**：新增可配置的气泡操作栏，支持复制、编辑、重新生成、消息信息与助手回复完成时间戳；可按角色配置动作列表、显隐与禁用条件，支持追加业务按钮或用 `bubble-action` 插槽自定义；编辑与重新生成仅开放最新用户回合，Kit 新增重放能力；Token 用量统一为 `ChatTokenUsage`，模型配置新增 `includeUsage` 与 `mapUsage`，信息面板默认展示模型、结束原因、时间与输入 / 输出 / 总 Token。 by @SonyLeo in [#501](https://github.com/opentiny/tiny-robot/pull/501)
- **Chat MCP 与 WebMCP**：抽取公共 MCP Adapter 契约，将 WebMCP 作为 MCP 的一种工具来源，组件、Kit 与 Chat Runtime 复用同一套工具发现、调用、状态管理与生命周期能力；新增 `McpAdapter` 契约、`createWebMcpAdapter` 与 `createCompositeMcpAdapter`，统一使用 `mcp: { servers, adapters }` 配置，支持运行时动态注册 MCP Server、SSE 与 Streamable HTTP Transport，页面工具与外部 MCP 共存；工具名超限时生成稳定短别名并映射回原始工具名。 by @xuanlid in [#503](https://github.com/opentiny/tiny-robot/pull/503)

**组件与扩展**

- **QuickAssist**：新增框架无关的划词助手 `createQuickAssist`，支持文本选择校验、上下文构建（可带附近文本与业务数据、可脱敏）、推荐解析、定位、触发器与对话面板、键盘交互及焦点恢复，并提供 ESM 与 UMD 产物；新增程序化激活 `activate()` 与自定义选区源 `registerSource()`，支持从页面按钮、业务元素及编辑器选区唤起；单次激活可覆盖推荐模板与异步提供器，新增 `validateSuggestion` 与共享主题配置 `configureVanillaTheme()`。 by @hexqi in [#427](https://github.com/opentiny/tiny-robot/pull/427) [#466](https://github.com/opentiny/tiny-robot/pull/466)
- **AskUser 气泡渲染器**：Bubble 新增 `ask_user` 内容渲染器，支持选择、文本、确认三类步骤，跟踪答案与进度，发出状态事件并展示已提交结果；新增 `useAskUser`，提供状态归一化、答案选择、导航、提交、重试与展开操作。 by @xuanlid in [#446](https://github.com/opentiny/tiny-robot/pull/446)
- **Skill 详情**：SkillExtensionDetail 由标签页改为文件浏览器与内容查看器，支持 Markdown 编辑与预览、文件与文件夹操作（新建、重命名、删除）、资源加载与下载、未保存切换提示。 by @xuanlid in [#494](https://github.com/opentiny/tiny-robot/pull/494)
- **Skill 导入**：支持从 ZIP、TAR、TAR.GZ、TGZ 压缩包导入 Skill，浏览器与 Node.js 均可用，校验路径、压缩包结构与配置上限；导入表单新增压缩包输入类型、选择、校验与专属报错信息。 by @SonyLeo in [#502](https://github.com/opentiny/tiny-robot/pull/502)
- **工具提示**：MCP 扩展详情页的工具名与描述改为原生 `title` 属性，截断文本悬停可见；Demo 的内置、远程与手动 MCP `query` 工具定义补齐描述。 by @SonyLeo in [#509](https://github.com/opentiny/tiny-robot/pull/509)
- **Sender 输入前缀**：`input-prefix` 插槽现在单行模式也渲染（原来只在多行模式出现，单行写长切到多行后才出现）；多行模式不变，仍仅作用于首行；单行新增渲染不影响已有插槽位置。 by @SonyLeo in [#532](https://github.com/opentiny/tiny-robot/pull/532)
- **Sender 发送按钮常驻**：新增 `alwaysShowSubmit` 配置（默认 `false`），设为 `true` 后输入为空时发送按钮也常驻显示（禁用状态），`loading` 时仍显示停止按钮；单行与多行模式均支持，Chat 可通过 `ui.sender.alwaysShowSubmit` 透传。 by @SonyLeo in [#529](https://github.com/opentiny/tiny-robot/pull/529)

**工具与开发工具**

- **Kit 会话级 Skill 加载**：新增 `scope: 'session'`，首次有效请求前建立 Skill 摘要目录，模型按需调用 `load_skills` 加载正文，正文随 Tool 结果追加进上下文，后续轮次沿用目录与已加载正文，也可用 `list_skill_files` / `read_skill_file` 按需读取资源；原按轮 `auto` / `manual` / `none` 配置与类型继续兼容，`@` 指定改为写本条消息 metadata；工具审批恢复时重查可用性，不可用时调用置为 `denied`。 by @gene9831 in [#517](https://github.com/opentiny/tiny-robot/pull/517)
- **AskUser 运行时工具**：Kit 新增 `ask_user` 协议，支持结构化问题、答案校验、跳过答案归一化与输入 / 答案数量限制；toolPlugin 注册并暂停 AskUser 调用，推迟同轮其他工具调用，记录最终结果，Vue 侧处理取消、提交答案与恢复调用。 by @xuanlid in [#444](https://github.com/opentiny/tiny-robot/pull/444)

### 🐛 问题修复

- **QuickAssist**：修复输入区与亮暗主题的设计检视问题，多行输入按内容展开（默认最多两行，可通过 `input.maxRows` 调整），内容溢出时显示固定 4x16px 的常显滚动条；统一入口、浮层、推荐问题与发送状态的配色，Popover 宽 344px，输入区单行 312x40px、多行 312x84px；`input.autoFill` 默认关闭，划词默认上限 8000 个 Unicode 码点，输入获得焦点后保留选区高亮。 by @hexqi in [#471](https://github.com/opentiny/tiny-robot/pull/471)
- **Sender**：提交时直接读取最新内容与字数做校验，修复 Suggestion 更新与模式切换焦点恢复问题；主要交互测试从页面级 E2E 迁移到 Playwright 组件测试，保留 5 个页面冒烟测试。 by @SonyLeo in [#499](https://github.com/opentiny/tiny-robot/pull/499)
- **Layout / Chat**：切换 aside 模式（dock / rail / drawer）与响应式断点变化时临时跳过过渡动画，避免闪烁与布局跳动。 by @SonyLeo in [#521](https://github.com/opentiny/tiny-robot/pull/521)
- **ExtensionManager**：当前标签页没有未安装项时隐藏“可安装”分区，仅因搜索过滤导致为空时仍展示。 by @SonyLeo in [#524](https://github.com/opentiny/tiny-robot/pull/524)
- **QuickAssist**：选区完全滚出可视区域时输入浮层关闭并发出 `anchor-invalid` 事件（此前浮层可能停留在已不可见的选区上）；部分可见时浮层保持打开；覆盖部分可见、完全裁剪、滚回复选等场景。 by @hexqi in [#559](https://github.com/opentiny/tiny-robot/pull/559)
- **Sender**：复制含自定义嵌套块的内容时按实际选区与段落边界序列化纯文本，修复容器与内部段落重复加分隔符导致的多余换行（如 `head`、`quoted`、`tail` 全选复制曾得到 `head\n\nquoted\ntail`）；保留真实空段落、首尾空行与普通文本中的 U+200B；接 #537 留待 #549 跟踪的嵌套块复制问题。 by @SonyLeo in [#557](https://github.com/opentiny/tiny-robot/pull/557)
- **Chat MCP**：修复远程 MCP 服务断开时首轮对话在请求模型前就被终止的问题（#552）：单个服务刷新失败时将其隔离并标记禁用状态，等待其他服务刷新完成后继续聊天，本地 WebMCP 页面工具不再受牵连；故障服务保留错误状态，支持重新启用；同时补齐 WebMCP 安全上下文要求与 `modelContext` 缺失的排查说明。 by @xuanlid in [#560](https://github.com/opentiny/tiny-robot/pull/560)
- **Skill 详情**：点击文件或文件夹「重命名」后输入框自动聚焦并选中原名称，可直接键入；修复控制台 `focus is not a function` 报错（文件树循环中重命名输入框的 ref 读取方式有误）。 by @xuanlid in [#556](https://github.com/opentiny/tiny-robot/pull/556)
- **Playground**：预览可能报错 `markdown-it` 无默认导出——Import Map 把 `markdown-it`、`dompurify`、`@vueuse/core`、`echarts` 映射到 UMD 文件导致；现改映射到 ESM CDN 地址；Skill Markdown 编辑器改为异步加载；移除默认模板中 TinyRobot 样式导入的 `layer(base)`，修复 Tiptap 样式覆盖 Sender 单行 `white-space: nowrap` 导致长文本溢出检测失效的问题；不改 Sender 与 Chat 组件 API。 by @SonyLeo in [#536](https://github.com/opentiny/tiny-robot/pull/536)
- **Sender**：纯文本换行处理统一——`modelValue` 与 `defaultValue` 按纯文本解析，规范 CRLF，以单个 `\n` 表示段落换行并保留真实首尾空行；草稿读取、模型更新与默认提交共用段落文本读取规则，字数校验计入段落换行；Mention / Template 结构化提交保留段落边界。 by @SonyLeo in [#537](https://github.com/opentiny/tiny-robot/pull/537)
- **Kit**：部分兼容 OpenAI 的自定义模型会把 SSE 数据行返回为 `data:{...}`（冒号后无空格），Kit 原先只识别 `data: `，导致这些响应分片被跳过、助手不显示对应内容；现两种格式都能解析。 by @SonyLeo in [#533](https://github.com/opentiny/tiny-robot/pull/533)
- **Sender**：输入 `@` 筛选候选或把光标移到已匹配查询中间后，选中候选会将 `@` 与整段查询完整替换为 Mention 标签（此前标签后会残留查询文字，如 `@data` 选完剩 `data`）；查询前后的正文保留。 by @gene9831 in [#525](https://github.com/opentiny/tiny-robot/pull/525)
- **QuickAssist**：划词入口调整为 28px 高（推荐问题按钮 28px，发送按钮 24×24px）；划词超限时入口图标透明度设为 0.5，浅色与深色主题均覆盖。 by @hexqi in [#526](https://github.com/opentiny/tiny-robot/pull/526)

### 📝 文档

- **QuickAssist 文档**：完善首次接入与进阶使用指南，重组章节并增加快速跳转与 FAQ，补充组件职责、平台支持、生命周期、原生划词与主动激活的行为边界；新增精简基础示例，划词体验扩充为 87 个字符，可直接观察 50 字输入限制、预填与超限禁用；明确 `query` / `prompt` / `context` 的关系与业务脱敏前提，补齐主动激活、主题、安全属性、类型与事件参考；按 0.5.2 使用场景更新安装说明与 NPM / CDN 示例，以 SVG 流程图替换纯文本数据流图。 by @hexqi in [#511](https://github.com/opentiny/tiny-robot/pull/511)
- 修复渲染器上下文与存储相关的失效锚点。 by @gene9831
- **Skill 文档**：按查看定义、编辑与保存、导入、进阶配置、API 的顺序重组 Skill 导入与编辑指南；补齐本地目录导入步骤、各类 Loader 对空目录的支持差异、`directories` 保存与恢复说明；用 Memory Storage 演示改正文、建空目录、保存重读；增加 390px 窄屏回归测试。 by @xuanlid in [#535](https://github.com/opentiny/tiny-robot/pull/535)
- **WebMCP 文档**：重构首次接入指南，围绕 `get-page-info` 与 `set-page-section` 两个页面工具按“体验工具 → 注册工具 → 创建 Adapter → 接入 Kit/Chat → 验证调用 → 清理与扩展”组织；修正 `AbortController` 用法、首次工具发现时机（先等 `adapter.refresh()`）、Kit `responseProvider` SSE 请求示例；区分页面工具注销、Adapter 关闭、Server 移除与 Adapter 移除的职责边界。 by @xuanlid in [#528](https://github.com/opentiny/tiny-robot/pull/528)
- **TinyPro + TrChat WebMCP 指南**：新增最佳实践文档，涵盖初始化、WebMCP 接线、页面工具生命周期与可选跨页面导航；链接独立维护的完整示例项目；基于 TinyPro `1.6.0` 验证手动接入流程。 by @SonyLeo in [#520](https://github.com/opentiny/tiny-robot/pull/520)
- **GenUI 指南**：新增 TrChat 接入 GenUI SDK 的最佳实践文档，介绍从模型输出 Schema、渲染校验到表单提交与按轮次控制 GenUI 的完整流程；可运行示例在独立分支，附演示动图。 by @SonyLeo in [#514](https://github.com/opentiny/tiny-robot/pull/514)

## v1.0.0

`2026-11-10`

> [!IMPORTANT]
> **升级提示**：
> - `McpServerPicker` 已弃用，现有代码仍可使用。新功能建议采用 `ExtensionManager`，具体步骤见 [McpServerPicker 迁移指南](../migration/v1.0/mcp-server-picker.md)。
> - `Container` 已弃用并保留兼容。新布局建议使用 `Layout`（`TrLayout`），迁移时需按区域插槽和布局模式重新配置。参见 [Container 迁移指南](../migration/v1.0/container.md)。
> - CLI 的 `add chat` 现在将聊天代码生成到 `src/tiny-robot-chat/`，不再修改应用入口；应用需自行挂载生成的 `TinyRobotChat`，组件样式由生成代码导入。参见 [CLI 接入指南](./cli-integration.md)。

### ✨ 新特性

**聊天界面与运行时**

- **Chat**：新增 `@opentiny/tiny-robot-chat`，提供由 Runtime 驱动的 `TrChat` 和由应用数据驱动的 `TrChatUI`；可组合会话、消息、输入区、模型选择与页面布局。详见 [Chat 聊天界面](../suites/chat.md)。 by @SonyLeo in [#411](https://github.com/opentiny/tiny-robot/pull/411)
- **Chat 界面定制**：支持配置输入工具栏，在自定义渲染器中访问聊天上下文，并通过消息目录快速跳转到用户消息。 by @SonyLeo in [#460](https://github.com/opentiny/tiny-robot/pull/460) [#464](https://github.com/opentiny/tiny-robot/pull/464)
- **Chat 扩展管理**：内置面板支持添加 MCP 服务和管理工具，也可注册 Skills 等应用页签。 by @SonyLeo in [#451](https://github.com/opentiny/tiny-robot/pull/451) and by @gene9831 in [#461](https://github.com/opentiny/tiny-robot/pull/461)
- **Chat Runtime**：新增 `useChatRuntime`、`useChatRuntimeFromConversation` 等入口，支持模型服务配置、复用 Kit 会话和接入 MCP 工具；应用也可通过适配器连接自定义界面。详见 [Chat 运行时](../suites/chat-runtime.md)。 by @SonyLeo in [#412](https://github.com/opentiny/tiny-robot/pull/412) [#425](https://github.com/opentiny/tiny-robot/pull/425)

**组件与扩展**

- **ExtensionManager**：新增通用扩展管理组件，支持按标签页浏览、搜索筛选、已安装与可安装分区及操作事件；`ExtensionCard` 和 `ExtensionCardGrid` 也可单独使用。同时提供 MCP 添加与详情、Skill 导入与详情组件，由应用负责持久化和后续操作。 by @gene9831 in [#389](https://github.com/opentiny/tiny-robot/pull/389) [#390](https://github.com/opentiny/tiny-robot/pull/390) [#428](https://github.com/opentiny/tiny-robot/pull/428) [#429](https://github.com/opentiny/tiny-robot/pull/429)
- **ModelSelector**：新增模型选择器，支持搜索、分组和自定义触发器，可按模型配置思考强度、联网搜索等设置。SVG 包新增常见模型提供商图标。 by @SonyLeo in [#392](https://github.com/opentiny/tiny-robot/pull/392) [#393](https://github.com/opentiny/tiny-robot/pull/393) [#483](https://github.com/opentiny/tiny-robot/pull/483)
- **Sender**：多行模式新增 `input-prefix` 插槽，可在首行输入前放置自定义内容；Template Select 新增 `appendTo` 配置，可指定下拉菜单的挂载位置。 by @SonyLeo in [#394](https://github.com/opentiny/tiny-robot/pull/394) [#408](https://github.com/opentiny/tiny-robot/pull/408)

**工具与开发工具**

- **工具调用**：Kit 支持暂停、恢复或拒绝待确认的工具调用，暂停回合可持久化并在重建引擎后恢复，还可限制单轮工具调用次数；Bubble 提供相应的允许、拒绝交互，由应用将操作转发给 Kit。 by @xuanlid in [#395](https://github.com/opentiny/tiny-robot/pull/395) [#418](https://github.com/opentiny/tiny-robot/pull/418) and by @gene9831 in [#406](https://github.com/opentiny/tiny-robot/pull/406)
- **CLI**：新增独立 Chat 项目模板；`add chat` 可向现有 Vue 项目注入聊天功能，并提供变更预览与失败回滚；`create` 和 `add chat` 支持通过 `--runtime-version` 指定 TinyRobot 依赖版本。 by @SonyLeo in [#441](https://github.com/opentiny/tiny-robot/pull/441) [#442](https://github.com/opentiny/tiny-robot/pull/442)

### 🔨 优化改进

- **BubbleList**：异步渲染内容增高时继续跟随底部；用户向上滚动后暂停自动跟随，返回底部后恢复。 by @gene9831 in [#421](https://github.com/opentiny/tiny-robot/pull/421)
- **Reasoning**：批量处理思考内容的渲染更新，减少流式输出时的重复刷新。 by @gene9831 in [#387](https://github.com/opentiny/tiny-robot/pull/387)

### 🐛 问题修复

- **Bubble**：修复消息正文为空时思考内容、加载状态、工具调用及自定义消息内容无法显示的问题；同时修复错误渲染器兼容性及图文混合内容的渲染异常。 by @gene9831 in [#424](https://github.com/opentiny/tiny-robot/pull/424) [#438](https://github.com/opentiny/tiny-robot/pull/438) [#443](https://github.com/opentiny/tiny-robot/pull/443)
- **History**：修复不可变数据更新后的条目状态丢失，以及操作菜单定位异常。 by @gene9831 in [#410](https://github.com/opentiny/tiny-robot/pull/410) [#419](https://github.com/opentiny/tiny-robot/pull/419)
- **Anchor**：修复展开状态下标记位置偏移，并调整条目的点击区域。 by @SonyLeo in [#409](https://github.com/opentiny/tiny-robot/pull/409)
- **useConversation**：修复异步存储加载返回空列表时，`onLoad` 未包含加载期间新建会话的问题。 by @gene9831 in [#450](https://github.com/opentiny/tiny-robot/pull/450)

### 📝 文档

- 新增 Chat 与 Runtime 使用指南、MCP/Skill 扩展管理实践，以及多种聊天产品界面示例；同步完善 Bubble、Sender 等组件文档。 by @SonyLeo in [#435](https://github.com/opentiny/tiny-robot/pull/435) [#439](https://github.com/opentiny/tiny-robot/pull/439) [#440](https://github.com/opentiny/tiny-robot/pull/440) and by @gene9831 in [#436](https://github.com/opentiny/tiny-robot/pull/436) [#445](https://github.com/opentiny/tiny-robot/pull/445)
- 优化文档页宽屏布局、页头和移动端导航。 by @xuanlid in [#385](https://github.com/opentiny/tiny-robot/pull/385)

## v0.5.1

`2026-08-10`

### ✨ 新特性

**组件**

- **Sender**：新增外部内容注册机制，支持通过 `useSenderContentRegistration` 注册附件等外部内容，并在 `submit` 事件的 `extra.externalPayloads` 中透传；`TrAttachments` 嵌套在 `TrSender` 内时可自动参与提交。 by @xuanlid in [#382](https://github.com/opentiny/tiny-robot/pull/382)

### 🐛 问题修复

- **思考插件**：修复 `reasoning_content` 仅包含空白字符时被误判为空的问题，确保有效的思考内容能正常触发思考状态。 by @gene9831 in [#384](https://github.com/opentiny/tiny-robot/pull/384)

### 🔨 优化改进

**开发工具**

- **CLI**：更新 CLI 至 0.5.0，同步 basic/chat 模板依赖与 DeepSeek V4 模型配置。 by @SonyLeo in [#379](https://github.com/opentiny/tiny-robot/pull/379)

### 📝 文档

- **Skill 示例**：优化 Skill 的文档示例，适配暗色主题；同步 playground 的 importmap by @gene9831 in [#383](https://github.com/opentiny/tiny-robot/pull/383)


## v0.5.0

`2026-07-16`

### ✨ 新特性

**组件**

- **Layout**: 新增布局组件，支持侧边栏折叠与拖拽缩放、浮动面板以及代理滚动条，适用于常规聊天页和浮层式聊天界面。 by @SonyLeo in [#364](https://github.com/opentiny/tiny-robot/pull/364)
- **Anchor**: 新增锚点导航组件，支持长内容和长对话的目录导航、搜索高亮及目标定位反馈。 by @SonyLeo in [#322](https://github.com/opentiny/tiny-robot/pull/322) [#335](https://github.com/opentiny/tiny-robot/pull/335) [#337](https://github.com/opentiny/tiny-robot/pull/337)
- **Bubble**: 新增统一的 `bubble-event` 事件通道和 `state-change` 状态联动，并支持在 provider 中配置气泡容器与内容区域的 attributes。 by @gene9831 in [#332](https://github.com/opentiny/tiny-robot/pull/332) [#362](https://github.com/opentiny/tiny-robot/pull/362)
- **Sender**: 字符数改为按字素簇统计，可准确处理 Emoji 和组合字符；新增 `hasExternalContent` 属性，使附件等外部内容也能参与发送状态判断。 by @SonyLeo in [#313](https://github.com/opentiny/tiny-robot/pull/313) and by @xuanlid in [#375](https://github.com/opentiny/tiny-robot/pull/375)
- **Icons**: 新增 SVG 图标资源及对应使用示例。 by @SonyLeo in [#340](https://github.com/opentiny/tiny-robot/pull/340)

**工具**

- **Kit Skills**: 新增 Agent Skills 工具链，支持从浏览器文件、Node.js 文件系统和 GitHub 仓库加载 Skill，并通过 Memory、IndexedDB 或文件系统进行存储；支持由应用指定或由模型自动匹配 Skill，以及通过响应式 `skillPlugin` 接入 Vue 消息流程。 by @gene9831 in [#366](https://github.com/opentiny/tiny-robot/pull/366) [#367](https://github.com/opentiny/tiny-robot/pull/367) [#368](https://github.com/opentiny/tiny-robot/pull/368) [#373](https://github.com/opentiny/tiny-robot/pull/373)
- **useMessage**: 抽离消息核心引擎并迁移到适配器架构，使消息处理能力可以在 Vue 和原生 JavaScript 场景中复用。 by @gene9831 in [#325](https://github.com/opentiny/tiny-robot/pull/325)
- **toolPlugin**: 支持聚合运行时工具提供者并追踪工具来源，便于根据当前消息上下文动态提供模型工具。 by @gene9831 in [#365](https://github.com/opentiny/tiny-robot/pull/365)

**开发工具**

- **CLI**: 新增 TinyRobot 项目脚手架以及 `create`、`add chat` 命令，支持创建完整项目，或向已有 Vue 项目添加聊天页面。 by @gene9831 in [#320](https://github.com/opentiny/tiny-robot/pull/320) [#354](https://github.com/opentiny/tiny-robot/pull/354) [#355](https://github.com/opentiny/tiny-robot/pull/355)

### 🔨 优化改进

- **Reasoning**: 思考气泡默认展开，减少查看推理内容时的额外操作。 by @gene9831 in [#311](https://github.com/opentiny/tiny-robot/pull/311)
- **暗色主题**: 优化 McpServerPicker、Attachments、Dropdown、Suggestion、Feedback 和 Welcome 等组件在暗色模式下的颜色与交互状态。 by @SonyLeo in [#342](https://github.com/opentiny/tiny-robot/pull/342) [#348](https://github.com/opentiny/tiny-robot/pull/348) [#349](https://github.com/opentiny/tiny-robot/pull/349) and by @gene9831 in [#336](https://github.com/opentiny/tiny-robot/pull/336)
- **构建产物**: 完善 CSS 的 `sideEffects` 声明，确保组件样式在打包优化时被正确保留。 by @gimmyhehe in [#312](https://github.com/opentiny/tiny-robot/pull/312)

### 🐛 问题修复

- **Layout**: 稳定组件声明类型，并修正插槽存在性判断。 by @SonyLeo in [#374](https://github.com/opentiny/tiny-robot/pull/374)
- **Bubble**: 修复非标准模型接口返回空 `reasoning_content` 时的渲染问题。 by @gene9831 in [#330](https://github.com/opentiny/tiny-robot/pull/330)
- **Attachments**: 修复附件列表归一化处理异常。 by @SonyLeo in [#334](https://github.com/opentiny/tiny-robot/pull/334)
- **Sender**: 修复动作按钮 Tooltip 间距和部分场景下的渲染异常。 by @SonyLeo in [#327](https://github.com/opentiny/tiny-robot/pull/327)

## v0.4.1

`2026-03-02`

### 📝 文档

- 新增 Issue 模板与贡献指南，更新 README 文档与包元数据。 by @Gene in [#307](https://github.com/opentiny/tiny-robot/pull/307) [#309](https://github.com/opentiny/tiny-robot/pull/309)

## v0.4.0

`2026-02-12`

> [!IMPORTANT]
> **Breaking Changes**:
> - **Bubble / Sender / Kit**: 气泡组件、消息发送组件和 Kit 工具整体重构，引入可插拔渲染器与插件体系，统一消息模型与存储抽象，内部结构与部分类型定义有较大调整，升级时请参考最新文档与迁移指引。

### ✨ 新特性

**组件**

- **Sender**: 基于 Tiptap 重构输入架构，支持扩展机制（Template、Mention、Suggestion 等）；拆分动作按钮与布局组件；支持 `enterkeyhint` 移动端输入优化；支持 `Ctrl+Enter` / `Shift+Enter` 等快捷键控制换行。 by @SonyLeo in [#283](https://github.com/opentiny/tiny-robot/pull/283) [#292](https://github.com/opentiny/tiny-robot/pull/292) [#263](https://github.com/opentiny/tiny-robot/pull/263)
- **Sender**: 优化录制状态下的图标展示效果。 by @SonyLeo in [#285](https://github.com/opentiny/tiny-robot/pull/285)
- **Bubble**: 支持 OpenAI 风格消息结构（`tool_calls`、`reasoning_content` 等）；基于匹配规则选择渲染器，支持复杂结构与多模态消息渲染。 by @Gene in [#266](https://github.com/opentiny/tiny-robot/pull/266) [#286](https://github.com/opentiny/tiny-robot/pull/286)
- **BubbleList**: 支持消息分组渲染，处理 user 单条消息对应 assistant 多条消息的场景。 by @Gene in [#305](https://github.com/opentiny/tiny-robot/pull/305)
- **McpServerPicker**: 新增 `header-actions` 插槽，支持在面板头部注入自定义操作。 by @SonyLeo in [#274](https://github.com/opentiny/tiny-robot/pull/274)

**工具**

- **useMessage**: 引入插件体系与生命周期钩子，支持在请求前、流式响应等阶段扩展处理逻辑。 by @Gene in [#286](https://github.com/opentiny/tiny-robot/pull/286)
- **useConversation**: 重构会话管理架构，将会话列表 `conversations` 与消息 `messages` 解耦，读取会话列表时不再一次性加载全部消息，并通过后台引擎池支持多个对话同时“在后台运行”且随时切换。 by @Gene in [#304](https://github.com/opentiny/tiny-robot/pull/304)
- **Kit 存储**: 抽象统一存储策略接口与工具函数；优化 LocalStorage 与 IndexedDB 实现。 by @Gene in [#286](https://github.com/opentiny/tiny-robot/pull/286)

### 🔨 优化改进

- **Sender**: 调整动作按钮、扩展与上下文管理结构；完善类型定义与内部模块划分。 by @SonyLeo in [#283](https://github.com/opentiny/tiny-robot/pull/283)
- **Bubble**: 重构气泡组件与渲染器实现；优化样式、动画与多类型内容组合渲染稳定性。 by @Gene in [#266](https://github.com/opentiny/tiny-robot/pull/266) [#286](https://github.com/opentiny/tiny-robot/pull/286)
- **BubbleList**: 优化消息分组逻辑，支持多角色与隐藏消息混合场景。 by @Gene in [#305](https://github.com/opentiny/tiny-robot/pull/305)

### 🐛 问题修复

- **useMessage**: 修复流式响应中 `choice.delta` 与 `choice.message` 同时存在时的数据合并问题。 by @Gene in [#297](https://github.com/opentiny/tiny-robot/pull/297)

## v0.3.3

`2026-01-29`

### 🐛 问题修复

- **Sender**: 更新提交事件与模板数据清理逻辑，修复在部分场景下存在模板残留或重复提交的问题 by @SonyLeo in [#293](https://github.com/opentiny/tiny-robot/pull/293)

## v0.3.2

`2026-01-28`

### ✨ 新特性

**组件**

- **Sender**: 支持使用 `Ctrl+Enter` 与 `Shift+Enter` 在输入框中插入换行，改善多行编辑体验 by @SonyLeo in [#263](https://github.com/opentiny/tiny-robot/pull/263)
- **Sender**: 使用 `IconRecordingWave` 图标替换原有波形图片资源，优化语音输入按钮视觉效果 by @SonyLeo in [#284](https://github.com/opentiny/tiny-robot/pull/284)
- **McpServerPicker**: 新增 `header-actions` 插槽，允许在面板头部区域自定义操作入口 by @SonyLeo in [#274](https://github.com/opentiny/tiny-robot/pull/274)

### 🐛 问题修复

- **Sender**: 使用响应式 ref 管理文件选择对话框选项，修复文件上传配置在部分场景下不同步的问题 by @SonyLeo in [#282](https://github.com/opentiny/tiny-robot/pull/282)

## v0.3.1

`2025-12-30`

### ✨ 新特性

**组件**

- **BubbleList**: `autoScroll` 功能启用后，新增支持用户手势打断和手动控制滚动到底部，自动滚动优化 by @Gene in [#270](https://github.com/opentiny/tiny-robot/pull/270)

**工具**

- **useConversation**: 添加可插拔存储策略，支持 LocalStorage 和 IndexedDB by @SonyLeo in [#275](https://github.com/opentiny/tiny-robot/pull/275)

### 🐛 问题修复

- **useConversation**: 修复保存会话时响应式对象转换问题 by @SonyLeo in [#271](https://github.com/opentiny/tiny-robot/pull/271)

## v0.3.0

`2025-11-24`

> [!IMPORTANT]
> **Breaking Changes**:
> - **History 历史组件**: Props 参数变更，具体迁移请参考最新文档

### ✨ 新特性

**组件**

- **History**: 新增 `item-prefix` 和 `item-title` 插槽，支持自定义历史项渲染 by @Gene in [#256](https://github.com/opentiny/tiny-robot/pull/256)
- **History**: 重构历史组件以提升移动端友好性 by @Gene in [#227](https://github.com/opentiny/tiny-robot/pull/227)
- **Bubble**: 支持为渲染组件配置 `defaultProps`，提供默认属性 by @Gene in [#253](https://github.com/opentiny/tiny-robot/pull/253)
- **Bubble**: 新增 `trailer` 插槽，增强插槽处理逻辑 by @Gene in [#237](https://github.com/opentiny/tiny-robot/pull/237)
- **Bubble**: 改进气泡组件，优化 trailer 插槽和样式增强 by @Gene in [#257](https://github.com/opentiny/tiny-robot/pull/257)
- **Bubble**: 增强 Bubble 组件，支持 CSS 变量 by @Gene in [#203](https://github.com/opentiny/tiny-robot/pull/203)
- **Bubble**: 新增自定义内容字段支持 by @Gene in [#186](https://github.com/opentiny/tiny-robot/pull/186)
- **Bubble**: 支持多种消息格式 by @Gene in [#123](https://github.com/opentiny/tiny-robot/pull/123)
- **BubbleList**: 新增隐藏角色支持 by @Gene in [#182](https://github.com/opentiny/tiny-robot/pull/182)
- **Sender**: 支持自定义语音输入功能 by @SonyLeo in [#245](https://github.com/opentiny/tiny-robot/pull/245)
- **Sender**: 支持自定义录音 UI 和节点点击事件 by @SonyLeo in [#246](https://github.com/opentiny/tiny-robot/pull/246)
- **Sender**: 新增 `tooltipPlacement` 属性，支持配置文件上传按钮提示框位置 by @SonyLeo in [#235](https://github.com/opentiny/tiny-robot/pull/235)
- **Sender**: 通过 `upload-popper-class` 自定义弹出框样式 by @SonyLeo in [#221](https://github.com/opentiny/tiny-robot/pull/221)
- **Sender**: 上传按钮和发送按钮扩展 by @SonyLeo in [#155](https://github.com/opentiny/tiny-robot/pull/155)
- **Sender**: 更新样式以使用 CSS 变量保持一致性 by @Gene in [#211](https://github.com/opentiny/tiny-robot/pull/211)
- **Sender**: 支持自定义选择建议项的按键 by @SonyLeo in [#205](https://github.com/opentiny/tiny-robot/pull/205)
- **Sender**: 新增 `autoSize` 属性支持，控制模板编辑器自适应尺寸 by @SonyLeo in [#255](https://github.com/opentiny/tiny-robot/pull/255)
- **Container**: 新增 `title` 属性和 `close` 事件 by @Gene in [#195](https://github.com/opentiny/tiny-robot/pull/195)
- **Container**: 更新样式和变量 by @Gene in [#210](https://github.com/opentiny/tiny-robot/pull/210)
- **Prompt**: 新增宽度相关的 CSS 变量，优化 UI 一致性 by @Gene in [#248](https://github.com/opentiny/tiny-robot/pull/248)
- **McpServerPicker**: MCP 服务器选择器组件 by @SonyLeo in [#125](https://github.com/opentiny/tiny-robot/pull/125)
- **McpServerPicker**: 更新样式以使用 CSS 变量 by @SonyLeo in [#219](https://github.com/opentiny/tiny-robot/pull/219)
- **McpAddForm**: MCP 添加表单组件及文档 by @SonyLeo in [#215](https://github.com/opentiny/tiny-robot/pull/215)
- **McpAddForm**: 更新样式以使用 CSS 变量保持一致性 by @Gene in [#218](https://github.com/opentiny/tiny-robot/pull/218)
- **DragOverlay**: 拖拽浮层组件 by @SonyLeo in [#147](https://github.com/opentiny/tiny-robot/pull/147)
- **DragOverlay**: 重构组件 CSS 变量和文档 by @SonyLeo in [#201](https://github.com/opentiny/tiny-robot/pull/201)
- **Attachments**: 附件组件 by @SonyLeo in [#148](https://github.com/opentiny/tiny-robot/pull/148)
- **SuggestionPopover**: 新增插槽以增强自定义能力 by @Gene in [#150](https://github.com/opentiny/tiny-robot/pull/150)
- **SuggestionPills**: 使用 useSlotRefs 重构建议按钮组组件 by @Gene in [#154](https://github.com/opentiny/tiny-robot/pull/154)
- **DropdownMenu**: 改进悬停处理 by @Gene in [#164](https://github.com/opentiny/tiny-robot/pull/164)
- **BasePopper**: 支持通过 CSS 变量自定义显示区域 by @Gene in [#169](https://github.com/opentiny/tiny-robot/pull/169)
- **BasePopper**: 暴露 update 方法 by @Gene in [#166](https://github.com/opentiny/tiny-robot/pull/166)
- **Theme**: 新增主题解决方案，支持多主题切换 by @Gene in [#189](https://github.com/opentiny/tiny-robot/pull/189)

**工具**

- **useConversation**: 增强会话加载功能，新增 `onLoaded` 回调和消息发送逻辑 by @Gene in [#232](https://github.com/opentiny/tiny-robot/pull/232)
- **useConversation**: 新增 `allowEmpty` 参数 by @Hexqi in [#223](https://github.com/opentiny/tiny-robot/pull/223)
- **useMessage**: 增强消息处理，新增完成原因支持 by @Gene in [#229](https://github.com/opentiny/tiny-robot/pull/229)
- **useMessage**: 新增 API `send`，新增选项 `events.onReceiveData` by @Gene in [#185](https://github.com/opentiny/tiny-robot/pull/185)
- **useMessage**: 增强文档和修复类型定义 by @Gene in [#202](https://github.com/opentiny/tiny-robot/pull/202)

**其他**

- **Playground**: 初始化 TinyRobot Playground 项目 by @Gene in [#249](https://github.com/opentiny/tiny-robot/pull/249)
- **Docs**: 将 Playground 集成到文档网站 by @Gene in [#247](https://github.com/opentiny/tiny-robot/pull/247)
- **Docs**: 新增侧边栏导航，增加指南和示例导航分组 by @Gene in [#252](https://github.com/opentiny/tiny-robot/pull/252)
- **Docs**: TinyRobot 文档样式优化 by @wuyiping in [#236](https://github.com/opentiny/tiny-robot/pull/236)
- **Docs**: 替换指定文本并优化文档样式 by @SonyLeo in [#226](https://github.com/opentiny/tiny-robot/pull/226)
- **E2E**: 构建 E2E 测试流程，实现容器组件测试 by @SonyLeo in [#199](https://github.com/opentiny/tiny-robot/pull/199)

### 🔨 优化改进

- **McpServerPicker**: 优化插件卡片边框颜色效果 by @SonyLeo in [#233](https://github.com/opentiny/tiny-robot/pull/233)
- **McpServerPicker**: 优化 MCP 面板样式和搜索方法 by @SonyLeo in [#192](https://github.com/opentiny/tiny-robot/pull/192)
- **McpServerPicker**: 新增插件添加状态并优化添加样式 by @SonyLeo in [#208](https://github.com/opentiny/tiny-robot/pull/208)
- **Sender**: 调整清除按钮的显示时机 by @SonyLeo in [#250](https://github.com/opentiny/tiny-robot/pull/250)
- **Sender**: 上传提示框默认位置改为 `top-end` by @SonyLeo in [#234](https://github.com/opentiny/tiny-robot/pull/234)
- **Sender**: 更新操作按钮图标 by @SonyLeo in [#217](https://github.com/opentiny/tiny-robot/pull/217)
- **Sender**: 移除默认建议过滤器并增强文本高亮功能 by @SonyLeo in [#179](https://github.com/opentiny/tiny-robot/pull/179)
- **Popper**: 改进 popper 组件响应性并更新演示 by @Gene in [#163](https://github.com/opentiny/tiny-robot/pull/163)
- **Build**: 外部化 @opentiny/vue 和 @opentiny/tiny-robot-svgs by @Gene in [#191](https://github.com/opentiny/tiny-robot/pull/191)

### 🐛 问题修复

- **Docs**: 修复文档构建时 'Element is missing end tag' 错误 by @Kagol in [#244](https://github.com/opentiny/tiny-robot/pull/244)
- **Docs**: 修复首页链接错误 by @Kagol in [#239](https://github.com/opentiny/tiny-robot/pull/239)
- **CI**: 修复源仓库 PR 的 E2E 测试流水线失败问题 by @SonyLeo in [#241](https://github.com/opentiny/tiny-robot/pull/241)
- **Assistant**: 修复 Assistant 演示会话问题 by @Gene in [#231](https://github.com/opentiny/tiny-robot/pull/231)
- **Sender**: 修复 Sender 组件工具提示弹出异常和相同文件选择问题 by @SonyLeo in [#206](https://github.com/opentiny/tiny-robot/pull/206)
- **Sender**: 修复示例项目中 Sender 组件宽度异常 by @SonyLeo in [#204](https://github.com/opentiny/tiny-robot/pull/204)
- **Sender**: 修复组件 footer-left 插槽位置错误 by @SonyLeo in [#197](https://github.com/opentiny/tiny-robot/pull/197)
- **McpServerPicker**: 修复暗色模式下标签页颜色异常 by @SonyLeo in [#220](https://github.com/opentiny/tiny-robot/pull/220)
- **McpServerPicker**: 修复 MCP 组件内置通知并优化插件标题 by @SonyLeo in [#207](https://github.com/opentiny/tiny-robot/pull/207)
- **McpServerPicker**: 更新 mcp-picker-server 表单类型值 by @SonyLeo in [#173](https://github.com/opentiny/tiny-robot/pull/173)
- **McpServerPicker**: 修复滚动条仅控制卡片列表显示 by @SonyLeo in [#198](https://github.com/opentiny/tiny-robot/pull/198)
- **McpServerPicker**: 为卡片描述添加 "title" 属性 by @SonyLeo in [#180](https://github.com/opentiny/tiny-robot/pull/180)
- **Sender**: 修复模板编辑器仅文本节点失焦问题 by @SonyLeo in [#190](https://github.com/opentiny/tiny-robot/pull/190)
- **Sender**: 修复提交模板内容时存在零宽字符 by @SonyLeo in [#184](https://github.com/opentiny/tiny-robot/pull/184)
- **Sender**: 修复模板编辑器光标位置和样式 by @SonyLeo in [#165](https://github.com/opentiny/tiny-robot/pull/165)
- **Sender**: 修复光标跳动和 IME 焦点丢失 by @Gene in [#176](https://github.com/opentiny/tiny-robot/pull/176)
- **Sender**: 修复 TS 5.9 及以上版本中 getComposedRanges 的类型兼容性 by @Gene in [#188](https://github.com/opentiny/tiny-robot/pull/188)
- **Bubble**: 修复函数和类 contentRenderer 不响应数据变化 by @Gene in [#187](https://github.com/opentiny/tiny-robot/pull/187)
- **History**: 修复 HistoryGroup 组件演示中缺少 TrHistory 导入 by @Gene in [#196](https://github.com/opentiny/tiny-robot/pull/196)
- **BaseSelect**: 使用 BaseSelect 组件替换 Select by @SonyLeo in [#214](https://github.com/opentiny/tiny-robot/pull/214)
- **Teleport**: 解决 createTeleport 中潜在的挂载失败 by @Gene in [#170](https://github.com/opentiny/tiny-robot/pull/170)
- **Compatibility**: 调整视口单位使用以兼容 Chrome < 108 by @Gene in [#167](https://github.com/opentiny/tiny-robot/pull/167)
- **Build**: 移除构建警告 by @SonyLeo in [#162](https://github.com/opentiny/tiny-robot/pull/162)

## v0.2.15

`2025-07-17`

### 🔨 优化改进

- **Sender**: 增强 CSS 变量以改进样式 by @SonyLeo in [#152](https://github.com/opentiny/tiny-robot/pull/152)
- **SuggestionPopover**: 增强 CSS 变量以改进样式 by @Gene in [#149](https://github.com/opentiny/tiny-robot/pull/149)

### 🐛 问题修复

- **SuggestionPills**: 优化容器宽度计算 by @Gene in [#144](https://github.com/opentiny/tiny-robot/pull/144)
- **Docs**: 修复文档导航样式 by @Hexqi in [#151](https://github.com/opentiny/tiny-robot/pull/151)
- **Docs**: 移除动态导入 enhanceApp mixin 以修复警告 by @Gene in [#157](https://github.com/opentiny/tiny-robot/pull/157)
- **CI/CD**: 新增 GitHub Pages 文档部署工作流 by @Hexqi in [#153](https://github.com/opentiny/tiny-robot/pull/153)
- **CI/CD**: 支持发布 alpha、beta、rc、latest 标签版本 by @Hexqi in [#156](https://github.com/opentiny/tiny-robot/pull/156)

## v0.2.14

`2025-07-07`

### 🔨 优化改进

- **BasePopper**: 简化插槽处理 by @Gene in [#128](https://github.com/opentiny/tiny-robot/pull/128)
- **Components**: 移除已弃用的 Question 和 Suggestion 组件，更新 Assistant 演示以使用 SuggestionPopover 和 SuggestionPills by @Gene in [#141](https://github.com/opentiny/tiny-robot/pull/141)

### 🐛 问题修复

- **Sender**: 修复提交快捷键触发换行 by @SonyLeo in [#140](https://github.com/opentiny/tiny-robot/pull/140)

## v0.2.13

`2025-07-03`

### ✨ 新特性

- **DropdownMenu**: 新增 `appendTo` 属性，设置菜单挂载的目标容器 by @Gene in [#137](https://github.com/opentiny/tiny-robot/pull/137)

## v0.2.12

`2025-07-03`

> [!IMPORTANT]
> **Breaking Change**: Sender 消息输入框模板编辑功能重新设计，相关用法请查看最新文档

### ✨ 新特性

- **Sender**: 模板组件及文档 by @SonyLeo in [#1](https://github.com/opentiny/tiny-robot/pull/1)

### 🔨 优化改进

- **Sender**: 改进模板编辑逻辑 by @gene9831
- **DropdownMenu**: 新增控制菜单项字重的 CSS 变量 `--tr-dropdown-menu-item-font-weight` by @Gene in [#135](https://github.com/opentiny/tiny-robot/pull/135)
- **SuggestionPills**: 移除 handleMouseenter 中自动滚动功能的冗余条件 by @Gene in [#133](https://github.com/opentiny/tiny-robot/pull/133)

## v0.2.11

`2025-06-28`

> [!IMPORTANT]
> **Breaking Change**: DropdownMenu 下拉菜单组件

### ✨ 新特性

- **DropdownMenu**: 增强悬停触发支持 by @Gene in [#127](https://github.com/opentiny/tiny-robot/pull/127)
- **SuggestionPills**: 新增溢出模式和自动滚动选项 by @Gene in [#129](https://github.com/opentiny/tiny-robot/pull/129)
- **ShadowDOM**: 支持 Shadow DOM teleport 兼容性 by @Gene in [#124](https://github.com/opentiny/tiny-robot/pull/124)
- **Suggestion**: 增强建议组件的事件处理 by @Gene in [#117](https://github.com/opentiny/tiny-robot/pull/117)

## v0.2.10

`2025-06-18`

### 🔨 优化改进

- **Sender**: 优化一些问题，实现输入框在加载状态时可以输入，支持 `stopText` 属性配置停止按钮的文本 by @SonyLeo in [#120](https://github.com/opentiny/tiny-robot/pull/120)

## v0.2.9

`2025-06-16`

### 🐛 问题修复

- **SuggestionPills**: 修复点击两次后弹出框才打开的问题 by @Gene in [#115](https://github.com/opentiny/tiny-robot/pull/115)

## v0.2.8

`2025-06-13`

### 🐛 问题修复

- **Sender**: 修复样式切换问题 by @SonyLeo in [#113](https://github.com/opentiny/tiny-robot/pull/113)

## v0.2.7

`2025-06-13`

### ✨ 新特性

- **Docs**: VitePress 文档支持开发模式下的 HMR by @Gene in [#107](https://github.com/opentiny/tiny-robot/pull/107)

### 🐛 问题修复

- **ShadowDOM**: 在 useScroll 中用 watchThrottled 替换 throttle 以兼容 Shadow DOM by @Gene in [#111](https://github.com/opentiny/tiny-robot/pull/111)

## v0.2.6

`2025-06-12`

### ✨ 新特性

- **Sender**: 新增侧边栏主题 by @SonyLeo in [#105](https://github.com/opentiny/tiny-robot/pull/105)
- **SuggestionPills**: 增强点击外部处理和 showAllButtonOn 属性 by @Gene in [#106](https://github.com/opentiny/tiny-robot/pull/106)

### 🔨 优化改进

- **Sender**: 重构紧凑类 by @SonyLeo in [#109](https://github.com/opentiny/tiny-robot/pull/109)

## v0.2.5

`2025-06-11`

### 🔨 优化改进

- **Sender**: 更新联想交互逻辑 by @SonyLeo in [#101](https://github.com/opentiny/tiny-robot/pull/101)

### 🐛 问题修复

- **Sender**: 修复模板输入 Shadow DOM 环境问题 by @SonyLeo in [#103](https://github.com/opentiny/tiny-robot/pull/103)
- **Tooltip**: 改进工具提示延迟处理和可见性逻辑 by @Gene in [#102](https://github.com/opentiny/tiny-robot/pull/102)

## v0.2.4

`2025-06-09`

### 🐛 问题修复

- **Sender**: 修复编辑块与文本垂直对齐 by @SonyLeo in [#98](https://github.com/opentiny/tiny-robot/pull/98)
- **Sender**: 移除停止生成工具提示 by @SonyLeo in [#99](https://github.com/opentiny/tiny-robot/pull/99)

## v0.2.3

`2025-06-09`

### ✨ 新特性

- **SuggestionPopover**: 增强建议弹出框，新增组件和工具提示功能 by @Gene in [#93](https://github.com/opentiny/tiny-robot/pull/93)
- **SuggestionPills**: 新增点击外部事件 by @Gene in [#95](https://github.com/opentiny/tiny-robot/pull/95)

### 🐛 问题修复

- **Sender**: 更新组件样式 by @SonyLeo in [#94](https://github.com/opentiny/tiny-robot/pull/94)
- **Tooltip**: 导出 TooltipContentProps 接口 by @Gene in [#96](https://github.com/opentiny/tiny-robot/pull/96)

## v0.2.2

`2025-06-05`

### 🐛 问题修复

- **Sender**: 修复失焦关闭弹出模态框和样式问题 by @SonyLeo in [#91](https://github.com/opentiny/tiny-robot/pull/91)
- **SuggestionPills**: 修复显示全部时更改容器宽度导致更多按钮消失 by @Gene in [#90](https://github.com/opentiny/tiny-robot/pull/90)
- **CI**: 更新环境为 Ubuntu 并更新 checkout action 版本 by @Gene in [#89](https://github.com/opentiny/tiny-robot/pull/89)
- **CI**: 修复 pnpm 缓存配置 by @ajaxzheng in [#87](https://github.com/opentiny/tiny-robot/pull/87)

## v0.2.1

`2025-06-04`

### 🐛 问题修复

- **SuggestionPills**: 修复弹出框在 SuggestionPills 中消失 by @Gene in [#85](https://github.com/opentiny/tiny-robot/pull/85)
- **CI**: 新增自动发布脚本 by @ajaxzheng in [#81](https://github.com/opentiny/tiny-robot/pull/81)

## v0.2.0

`2025-06-04`

### ✨ 新特性

**组件**

- **Sender**: 支持模板输入功能 by @SonyLeo in [#33](https://github.com/opentiny/tiny-robot/pull/33)
- **Sender**: 重构模板输入功能 by @SonyLeo in [#60](https://github.com/opentiny/tiny-robot/pull/60)
- **Sender**: 支持输入联想功能 by @SonyLeo in [#52](https://github.com/opentiny/tiny-robot/pull/52)
- **Sender**: 单行模式自动切换和快捷键切换 by @SonyLeo in [#40](https://github.com/opentiny/tiny-robot/pull/40)
- **Sender**: 更新语音输入功能 by @SonyLeo in [#42](https://github.com/opentiny/tiny-robot/pull/42)
- **Sender**: 固定发送状态服务文本 by @SonyLeo in [#46](https://github.com/opentiny/tiny-robot/pull/46)
- **Bubble**: 增强气泡组件，支持插槽并移除未使用的操作 by @Gene in [#34](https://github.com/opentiny/tiny-robot/pull/34)
- **History**: 新增历史组件及文档 by @Gene in [#29](https://github.com/opentiny/tiny-robot/pull/29)
- **Feedback**: 新增反馈组件及相关文档 by @Gene in [#32](https://github.com/opentiny/tiny-robot/pull/32)
- **Suggestion**: 新增建议组件及文档 by @SonyLeo in [#31](https://github.com/opentiny/tiny-robot/pull/31)
- **SuggestionPopover**: 新增建议弹出框组件及文档 by @Gene in [#59](https://github.com/opentiny/tiny-robot/pull/59)
- **SuggestionPills**: 新增建议按钮组组件 by @Gene in [#61](https://github.com/opentiny/tiny-robot/pull/61)
- **SuggestionPills**: 增强显示更多功能 by @Gene in [#70](https://github.com/opentiny/tiny-robot/pull/70)
- **DropdownMenu**: 新增下拉菜单组件及文档 by @Gene in [#61](https://github.com/opentiny/tiny-robot/pull/61)
- **ActionGroup**: 增强操作组，支持工具提示并重构图标按钮使用 by @Gene in [#36](https://github.com/opentiny/tiny-robot/pull/36)

**工具**

- **useConversation**: 新增会话管理工具 by @Hexqi in [#27](https://github.com/opentiny/tiny-robot/pull/27)

**其他**

- **Docs**: 新增 schema 卡片渲染演示 by @Gene in [#47](https://github.com/opentiny/tiny-robot/pull/47)

### 🔨 优化改进

- **History**: 更新历史数据结构，使用 'group' 替代 'date' 并增强文档 by @Gene in [#44](https://github.com/opentiny/tiny-robot/pull/44)
- **Sender**: 重构模板输入切换 content-editable 逻辑 by @SonyLeo in [#38](https://github.com/opentiny/tiny-robot/pull/38)
- **Sender**: 组件替换图标并解决一些审查意见 by @SonyLeo in [#58](https://github.com/opentiny/tiny-robot/pull/58)
- **Bubble**: 简化 VNode 属性处理 by @Gene in [#30](https://github.com/opentiny/tiny-robot/pull/30)
- **Icons**: 更新 SVG 图标和样式以保持一致性 by @Gene in [#25](https://github.com/opentiny/tiny-robot/pull/25)
- **Z-index**: 更新 z-index 值以使用 CSS 变量以便更好地维护 by @Gene in [#74](https://github.com/opentiny/tiny-robot/pull/74)
- **Sender**: 更新模板编辑器颜色 by @SonyLeo in [#77](https://github.com/opentiny/tiny-robot/pull/77)
- **Sender**: 优化模板删除位置逻辑 by @SonyLeo in [#78](https://github.com/opentiny/tiny-robot/pull/78)
- **Deprecation**: 标记 Question 和 Suggestion 组件为弃用状态 by @Gene in [#65](https://github.com/opentiny/tiny-robot/pull/65)
- **Build**: 构建和打包优化 by @Hexqi in [#49](https://github.com/opentiny/tiny-robot/pull/49)
- **Docs**: 修复和更新文档 by @Hexqi in [#51](https://github.com/opentiny/tiny-robot/pull/51)

### 🐛 问题修复

- **Sender**: 修复模板输入编辑问题 by @SonyLeo in [#68](https://github.com/opentiny/tiny-robot/pull/68)
- **Sender**: 修复问题联想弹出窗口显示时机 by @SonyLeo in [#69](https://github.com/opentiny/tiny-robot/pull/69)
- **Sender**: 修复文本宽度自适应和超出隐藏 by @SonyLeo in [#56](https://github.com/opentiny/tiny-robot/pull/56)
- **Sender**: 修复字数限制位置和超出标记 by @SonyLeo in [#55](https://github.com/opentiny/tiny-robot/pull/55)
- **Sender**: 更新 Sender 组件文档和样式问题 by @SonyLeo in [#28](https://github.com/opentiny/tiny-robot/pull/28)
- **Sender**: 修复文档和函数调用 by @SonyLeo in [#54](https://github.com/opentiny/tiny-robot/pull/54)
- **BubbleList**: 修复气泡列表自动滚动不工作 by @Gene in [#37](https://github.com/opentiny/tiny-robot/pull/37)
- **DropdownMenu**: 移除 Teleport to="body" 以兼容 Shadow DOM by @Gene in [#79](https://github.com/opentiny/tiny-robot/pull/79)
- **Style**: 修复一些样式问题并添加全局根 CSS by @Gene in [#72](https://github.com/opentiny/tiny-robot/pull/72)
- **AIModelConfig**: 添加可选属性以扩展 provider 并修复 handleSSEStream 相关问题 by @shenjunjian [#75](https://github.com/opentiny/tiny-robot/pull/75)
- **Compatibility**: 使用 ref 替换 useTemplateRef 以兼容 Vue 3.4 by @Gene in [#66](https://github.com/opentiny/tiny-robot/pull/66)
- **Docs**: 更新 vitepress-demo-plugin 以修复构建文档错误 by @Gene in [#45](https://github.com/opentiny/tiny-robot/pull/45)
