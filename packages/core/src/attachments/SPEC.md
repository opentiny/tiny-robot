---
component: Attachments
status: Active
packages:
  - '@opentiny/tiny-robot'
decisions: [DEC-0004]
---

# Attachments Specification

## 1. Scope & Non-goals

Vue 附件列表的迁移前契约。宿主管理上传、重试结果和外部数据回写。

## 2. Data Model & Public Contract

- 从 `@opentiny/tiny-robot` 导出 `Attachments` 和 `TrAttachments`。附件可提供 URL 或原生 File。列表归一化文件名、类型和状态，省略状态时使用 success。
- items 是宿主持有的有效附件列表。初始化时组件按 items 建立显示列表，初始化和外部 items 同步均不发出更新事件。移除时组件先从当前显示列表删除对应 ID，再依次发出 remove(file) 和 update:items(remaining) 作为候选值。宿主接受、转换或拒绝该候选值后，应把决定后的有效列表传回 items，组件以传入值同步显示。若宿主仍传入包含被移除附件的列表，附件会重新显示。disabled 隐藏移除入口并阻止移除。本基线仅验收该禁用语义。
- 重试发出 retry(file)，保留失败状态及 message，直到宿主传入更新后的附件。下载发出 download(MouseEvent, file)，宿主可取消默认动作。
- 支持 fileIcons、fileMatchers 和 actions。预览发出 preview(MouseEvent, file)，自定义动作发出 action({ action, file })。
- fileMatchers 对原生 File 与 URL 附件均生效，自定义匹配先于内置匹配。fileIcons 指定的图标优先于匹配器图标。
- 仅含 rawFile 的本地附件默认下载原始内容并沿用文件名。宿主取消 download 事件时跳过默认下载。组件创建的 Blob URL 在下载后及卸载时清理。
- 通用自定义动作先执行已配置的 handler(file)，再发出包含原始动作配置与对应附件的 action 事件。
- 宿主可调用 preview 事件参数的 preventDefault() 取消默认预览。默认预览打开所选成功图片，预览列表排除上传中和失败的图片。图片模式下点击上传中或失败的图片仍发出 preview 事件，但不打开预览。
- 图片优先使用宿主提供的 URL。仅有 rawFile 时，组件在浏览器中为同一 File 复用临时展示地址，供缩略图和默认预览使用。地址在 File 不再需要或组件卸载时释放，并与附件数据和事件参数分离。宿主管理自己传入的 URL。
- 打开的预览在其他附件更新时保留当前图片。所选附件移除、失去成功图片状态或图片来源被替换时关闭预览。无明确身份的附件仅在文件、URL 和名称组合在更新前后均唯一时匹配，避免同名同源项重建后接替已移除项的身份。更新前后来源均唯一时，仅修改名称也保留预览。
- 附件身份在过滤预览资格前确定，优先为整个列表匹配宿主 ID 和原对象，再按来源匹配。同源附件新增或状态变化不改变其他附件的选择。宿主为所选附件补充 ID 且图片来源不变时保留预览。

## 3. DOM & ARIA Contract

- 卡片显示文件名。失败卡片显示固定文案「上传失败」和「重试」按钮，附件 message 随重试参数传递。成功卡片显示类型和可用文件大小，悬停时显示下载等已配置操作。
- 初始指定 card 或 picture 时沿用对应模式。auto 随 items 更新，全为图片时采用 picture，存在非图片时采用 card。卡片模式下，上传中显示「上传中...」，由宿主回写成功状态后提供已配置的成功操作。
- 图片预览支持上一张、下一张和缩略图选择，主图内容随选择更新，首张禁用上一张，末张禁用下一张。
- 默认预览打开后聚焦关闭按钮，Tab 与 Shift+Tab 在预览内循环，Escape 关闭。点击主图等非交互区域后焦点保留在预览内。普通文档及开放的 Shadow DOM 中，关闭后在触发元素仍存在时恢复焦点。宿主取消默认预览时保持原焦点。
- 移除是名为「移除文件」的原生按钮。下载为链接，重试为原生按钮。交互沿用浏览器键盘行为。
- Tab 可访问当前模式和状态下可用的卡片操作，焦点进入时显示操作及焦点轮廓。成功图片提供具名预览按钮。卡片模式点击图片图标打开预览后，关闭时焦点返回图标。有独立预览操作时，Tab 聚焦该操作。disabled 仍只禁用移除。
- wrap=false 时列表自身横向滚动，320px 容器保持宽度，末项及其重试按钮完整可达。

## 4. Verification

- AT-01 验收重试、失败参数、宿主回写及下载签名。AT-02 验收移除顺序、父级清空及禁用。AT-03 验收真实滚动与末项互动。
- Vue CT、公开类型检查及共享 E2E 对照 5085133a4。复用应用层 Attachments 与 Sender 附件提交测试，以及 attachments/files-and-status 正式图。VIS-03 对应 attachments/no-wrap-end。
- Vue CT 验收本地图片展示和预览、URL 所有权及释放、无鼠标悬停的键盘操作。
