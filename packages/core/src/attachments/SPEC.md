---
component: Attachments
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot-styles'
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-react'
  - '@opentiny/tiny-robot-angular'
decisions: [DEC-0001, DEC-0002, DEC-0003, DEC-0004]
---

# Attachments Specification

## 1. Scope & Non-goals

Attachments 在 Vue、React、Angular 展示附件列表和上传状态。内部 FileCard 展示单个附件并转发交互，ImagePreview 在选定的图片列表内切换和关闭。宿主管理上传、重试结果和外部数据回写。文件接收、拖放和 Sender 的跨端实现独立维护。

## 2. Data Model & Public Contract

- 从 `@opentiny/tiny-robot` 导出 `Attachments` 和 `TrAttachments`。附件可提供 URL 或原生 File。列表归一化文件名、类型和状态，省略状态时使用 success。
- items 是宿主持有的有效附件列表。初始化时组件按 items 建立显示列表，初始化和外部 items 同步均不发出更新事件。移除时组件先从当前显示列表删除对应 ID，再依次发出 remove(file) 和 update:items(remaining) 作为候选值。宿主接受、转换或拒绝该候选值后，应把决定后的有效列表传回 items，组件以传入值同步显示。若宿主仍传入包含被移除附件的列表，附件会重新显示。disabled 隐藏移除入口并阻止移除。本基线仅验收该禁用语义。
- 重试发出 retry(file)，保留失败状态及 message，直到宿主传入更新后的附件。下载发出 download(MouseEvent, file)，宿主可取消默认动作。
- 支持 fileIcons、fileMatchers 和 actions。预览发出 preview(MouseEvent, file)，自定义动作发出 action({ action, file })。
- fileMatchers 对原生 File 与 URL 附件均生效，自定义匹配先于内置匹配。匹配函数以所属匹配器为 `this`，接收当前候选值。fileIcons 指定的图标优先于匹配器图标。
- 仅含 rawFile 的本地附件默认下载原始内容并沿用文件名。宿主取消 download 事件时跳过默认下载。组件创建的 Blob URL 在下载后及卸载时清理。
- 通用自定义动作先执行已配置的 handler(file)，再发出包含原始动作配置与对应附件的 action 事件。
- 宿主可调用 preview 事件参数的 preventDefault() 取消默认预览。默认预览打开所选成功图片，预览列表排除上传中和失败的图片。图片模式下点击上传中或失败的图片仍发出 preview 事件，但不打开预览。
- 数据模型以 [Core 类型](./types.ts) 为准。`rawFile` 与 `url` 共存时按本地附件识别，沿用宿主 URL、显式类型、名称、大小和 ID，并保留原生 File 引用。远程附件从显式名称、`filename` / `fileName` 和路径识别类型，保留 URL 查询参数和片段。缺省 ID 在同一来源位置保持稳定。宿主应为可重排附件提供唯一 ID。
- Vue 图片缩略图与默认预览优先使用宿主 URL。仅有原生 File 时在挂载后共享组件创建的 Blob URL，并在该来源不再用于列表或预览时释放。
- Vue 沿用旧版附件字段边界。操作处理函数、附件事件、`update:items` 和 Sender 注册值使用归一化后的 `Attachment` 声明字段，保留宿主传入的原生 File 引用。
- 来自同源 iframe 的 File 同样保留原始引用。旧 Vue 通过当前 realm 的 `instanceof File` 判断来源，可能把同时包含 URL 的跨 realm 文件转换为仅含 URL 的附件。本次按 `rawFile` 与 `url` 共存契约处理，事件接收方持有的 `rawFile` 因此可能与旧版不同。
- 列表由组件暂存移除结果。外部重新传入列表时覆盖这份结果，包括清空与恢复，外部同步不发事件。仅更新匹配器时更新剩余附件的类型并保留暂存的移除结果。Vue 深度观测同一数组，React 在父级重渲染时识别同一数组及条目的字段更新，Angular 信号输入使用新的数组引用发布变更。

| 契约       | Vue                                             | React                                               | Angular                                      |
| ---------- | ----------------------------------------------- | --------------------------------------------------- | -------------------------------------------- |
| 入口       | `Attachments` / `TrAttachments`                 | `Attachments`                                       | `TrAttachmentsComponent` / `tr-attachments`  |
| 列表       | `items` / `update:items`                        | `items` / `onItemsChange`                           | `items` / `itemsChange`                      |
| 移除、重试 | `remove(file)`、`retry(file)`                   | `onRemove(file)`、`onRetry(file)`                   | `remove`、`retry` 输出附件                   |
| 下载、预览 | `download(event, file)`、`preview(event, file)` | `onDownload(event, file)`、`onPreview(event, file)` | `download`、`preview` 输出 `{ event, file }` |
| 自定义动作 | `action({ action, file })`                      | `onAction({ action, file })`                        | `action` 输出 `{ action, file }`             |
| 类型图标   | Vue Component                                   | React ReactNode                                     | Angular TemplateRef 或原始 SVG 描述符        |

下载和预览传递原生 `MouseEvent`。监听器须同步调用 `preventDefault()`。动作配置控制成功卡片的操作名称和处理函数。图标依次尝试 `fileIcons`、同类型匹配器的图标、内置图标及 other。

## 3. DOM & ARIA Contract

- 卡片显示文件名。失败卡片显示固定文案「上传失败」和「重试」按钮，附件 message 随重试参数传递。成功卡片显示类型和可用文件大小，悬停时显示下载等已配置操作。
- 指定 card 或 picture 时沿用对应模式。auto 随 items 更新，非空且全为图片时采用 picture，空列表与混合列表采用 card。卡片模式下，上传中显示「上传中...」，由宿主回写成功状态后提供已配置的成功操作。
- 图片预览支持上一张、下一张和缩略图选择，主图内容随选择更新，首张禁用上一张，末张禁用下一张。当前聚焦的导航按钮在到达边界时禁用，焦点回到关闭按钮。
- 图片预览使用名为「图片预览」的原生模态对话框。打开时聚焦关闭按钮，Tab 和 Shift+Tab 在可用控件间循环，背景不可操作。可用 Escape 关闭，触发控件仍可聚焦时恢复焦点。
- 移除是名为「移除文件」的原生按钮。下载为链接，重试为原生按钮。交互沿用浏览器键盘行为。
- Vue 卡片操作可通过 Tab 访问，聚焦时显示操作和焦点提示。禁用移除时，其他操作保留原有键盘行为。
- wrap=false 时列表自身横向滚动，320px 容器保持宽度，末项及其重试按钮完整可达。

## 4. Interaction, Keyboard & IME

- 图片模式的卡片、卡片模式的图片图标和预览操作可以触发预览。成功图片以此次交互所选附件及其列表为预览快照。预览动作处理器或 preview 监听器同步替换列表时，preview 事件和默认预览仍对应触发这次交互的图片及列表。关闭按钮和遮罩背景均可关闭。导航按钮到达边界时禁用。原生按钮与链接使用浏览器键盘行为。
- 下载链接保留远程附件原有浏览器行为。仅含 File 的附件在取消和生命周期检查之后创建临时链接和 Blob URL。下载监听器同步卸载下载所属组件时跳过默认下载。组件释放创建的 URL、链接和待执行的浏览器回调，宿主传入的 URL 由宿主管理。
- 仅含 rawFile 的附件因同步卸载跳过下载时，取消占位链接的默认导航。配置的预览 handler 同步替换列表时，preview 事件保留处理器执行前捕获的附件，默认预览使用执行 handler 前的附件列表快照，事件顺序保持 handler 后发出 preview，并允许同步取消。
- Vue 将当前列表注册到 Sender 的 `attachments` 来源，外部同步或移除后使用当前值，卸载时注销。各适配器按实例持有列表与预览。无浏览器 DOM 的环境可导入 Core 并渲染 URL 附件。

## 5. Verification

- AT-01 验收重试、失败参数、宿主回写及下载签名。AT-02 验收移除顺序、父级清空及禁用。AT-03 验收真实滚动与末项互动。
- AT-04 验收预览切换、状态过滤及同步取消。AT-05 验收真实本地下载的文件名、内容和 Blob URL 释放。
- AT-06 验收预览焦点进入、双向循环、首尾边界焦点交接、关闭后焦点恢复及背景附件不受影响。
- Vue CT、公开类型检查及共享 E2E 对照 5085133a4。复用应用层 Attachments 与 Sender 附件提交测试，以及 attachments/files-and-status 正式图。VIS-03 对应 attachments/no-wrap-end。
