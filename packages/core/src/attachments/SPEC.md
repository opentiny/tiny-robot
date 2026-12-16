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
- items 外部更新后同步显示。移除时先从当前列表删除对应 ID，再依次发出 remove(file) 和 update:items(remaining)。disabled 隐藏移除入口并阻止移除。本基线仅验收该禁用语义。
- 重试发出 retry(file)，保留失败状态及 message，直到宿主传入更新后的附件。下载发出 download(MouseEvent, file)，宿主可取消默认动作。
- 支持 fileIcons、fileMatchers 和 actions。预览发出 preview(MouseEvent, file)，自定义动作发出 action({ action, file })。

## 3. DOM & ARIA Contract

- 卡片显示文件名。失败卡片显示固定文案「上传失败」和「重试」按钮，附件 message 随重试参数传递。成功卡片显示类型和可用文件大小，悬停时显示下载等已配置操作。
- 移除是名为「移除文件」的原生按钮。下载为链接，重试为原生按钮。交互沿用浏览器键盘行为。
- wrap=false 时列表自身横向滚动，320px 容器保持宽度，末项及其重试按钮完整可达。

## 4. Verification

- AT-01 验收重试、失败参数、宿主回写及下载签名。AT-02 验收移除顺序、父级清空及禁用。AT-03 验收真实滚动与末项互动。
- Vue CT、公开类型检查及共享 E2E 对照 5085133a4。复用应用层 Attachments 与 Sender 附件提交测试，以及 attachments/files-and-status 正式图。VIS-03 对应 attachments/no-wrap-end。
