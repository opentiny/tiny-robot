---
component: DragOverlay
status: Active
packages:
  - '@opentiny/tiny-robot'
decisions: [DEC-0004]
---

# DragOverlay & vDropzone Specification

## 1. Scope & Non-goals

Vue 拖放遮罩和文件接收指令的迁移前契约。宿主负责遮罩状态、目标和接收文件后的业务处理。

## 2. Data Model & Public Contract

- 根入口导出 DragOverlay、TrDragOverlay 和 vDropzone。遮罩由 isDragging 和 dragTarget 控制，目标为 HTMLElement 或 null。省略 isDragging 或 dragTarget 时不显示遮罩。省略 overlayTitle 时标题为空，省略 overlayDescription 时不显示描述行。fullscreen 省略时为 false，仅改变遮罩内容的内边距和虚线边框，不改变由目标测量值确定的定位和尺寸。各 prop 按当前输入渲染。
- 有效遮罩使用 fixed 定位，以目标 getBoundingClientRect() 的左上角和完整尺寸设置定位及 CSS 宽高。嵌套容器滚动时重新测量。目标为 null 时隐藏。
- 默认内容含「上传文件」图标、标题和描述。overlay 插槽接收 { isDragging }。遮罩不拦截指针，也不改变键盘焦点。
- vDropzone 使用 DropzoneBinding。省略 multiple 时默认为 true，maxFiles 默认为 3，maxSize 默认为 10MB（10 × 1024 × 1024 字节），disabled 默认为 false。每个绑定独立记录嵌套进入次数。首次进入回调 onDraggingChange(true, element)，计数归零回调 onDraggingChange(false, null)。

## 3. File Rejection & Lifecycle

- 放下时先发出 onDraggingChange(false, null)，再按需发出 onError(FileRejection) 和 onDrop(File[])。混合批次可同时拒绝并接受不同文件。
- maxFiles 超限拒绝整批。accept 支持扩展名、MIME 和通配符，maxSize 以字节计并包含上限。multiple=false 且有多个通过类型及大小校验的文件时，报告 file-count-exceeded，拒绝名单仅包含这些有效文件，即使同批还有类型不匹配或大小超限文件也如此。
- 同一批次同时存在类型不匹配和大小超限且未触发数量限制时，onError 一次报告全部拒绝文件，错误码为 file-size-exceeded，有效文件仍交给 onDrop。
- 禁用时忽略拖放。拖动中禁用立即结束当前拖动，重新启用从零计数。指令更新使用最新配置与回调，响应式绑定对象的原地变更同步生效。替换绑定及解绑时停止旧 watcher，解绑移除原生监听并结算活动拖动。

## 4. Verification

- DO-01 覆盖滚动前后、切换与移除目标、卸载后新实例。无全局 box-sizing 重置时，默认 40px 内边距使遮罩外框每轴比目标大 80px。容器裁剪后，遮罩仍以未裁剪的目标矩形定位。外框应否贴合可见边界由迁移 PR 评审。
- DZ-01 覆盖嵌套拖动及混合结果顺序，并验证回调接收原生 File、文件内容可读取。DZ-02 覆盖数量、大小、单文件模式及混合批次的拒绝名单，初始禁用复用 #578 的回归。DZ-03 保留 #578 的 8 条 CT，补测解绑后修改原响应式对象无回调，并由共享 E2E 验收禁用、恢复和解绑。
- Vue CT 另覆盖 DZ-02 的精确 MIME、MIME 通配符、大小上限与混合拒绝结果，以及 DZ-03 在同一元素上更换响应式绑定后的旧 watcher 清理和新绑定生效。
- Vue CT、公开类型检查及共享 E2E 对照 5085133a4。复用 drag-overlay/active 正式图。
