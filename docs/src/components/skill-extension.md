---
outline: [1, 3]
---

# Skill 扩展导入与详情

`SkillImportForm` 提供本地文件夹、ZIP/TAR 系列压缩包和 GitHub 三种 Skill 导入界面，并在解析成功后把 Skill 定义交给应用；`SkillExtensionDetail` 展示已取得的定义、说明和资源，并允许编辑 Skill 正文或文本资源。应用可以将两者放在自己的页面、Dialog 或 Drawer 中，并自行决定数据来源、保存方式及容器行为。

## 概览

### 适用场景

- 从本地文件夹、ZIP/TAR 系列压缩包或 GitHub 仓库路径取得一个 Skill 定义。
- 展示 Skill 的说明与资源清单，让用户了解已加载的内容。
- 与 [ExtensionManager](./extension-manager.md) 组合时，由应用处理通用操作事件，打开对应界面并更新扩展列表。

### 职责边界

导入表单管理输入、校验、解析中的加载状态和错误反馈；默认解析器由 kit 提供。**解析不等于持久化**：应用收到 Skill 定义后，仍需自行保存并更新扩展列表。详情组件负责读取定义提供的文本、二进制或懒加载资源，维护编辑状态并通过 `save` 输出新定义；长期持久化、弹窗标题、关闭和焦点管理由应用负责。

本页聚焦 Vue 导入与详情组件。若要把组件接入自己的扩展列表，可查看[扩展管理最佳实践](../best-practices/extension-manager-integration.md)。

## 快速开始：先看一个 Skill 定义

`@opentiny/tiny-robot-kit` 是组件库的 peer dependency。使用默认解析器前应安装两个包：

::: code-group

```bash [pnpm]
pnpm add @opentiny/tiny-robot @opentiny/tiny-robot-kit
```

```bash [yarn]
yarn add @opentiny/tiny-robot @opentiny/tiny-robot-kit
```

```bash [npm]
npm install @opentiny/tiny-robot @opentiny/tiny-robot-kit
```

:::

最小接入可以先直接准备一个内联 `SkillDefinition`，理解 `instructions`、`resources` 与详情组件之间的关系；这个示例不需要 GitHub 网络。

这里的 `SkillDefinition` 是应用传给组件的数据：`instructions` 对应 `SKILL.md` YAML 头部之后的正文，`resources` 对应文件树中的附加文件。文本资源通过 `path`、`kind`、`resourceId` 和 `text` 描述。实际 Vue 应用还需在入口文件中引入组件样式：

```ts
// src/main.ts
import '@opentiny/tiny-robot/dist/style.css'
```

<demo
  vue="../../demos/skill-import-form/basic.vue"
  title="最小 Skill 定义"
  description="使用内联 SkillDefinition 查看 SKILL.md 和文本资源，不依赖网络。"
/>

实际应用通常把 `SkillDefinition` 放在应用状态或 Storage 中，再传给 `SkillExtensionDetail`。导入表单和详情组件通过 `submit` 事件连接，不由组件自动持久化。

## 查看 Skill 详情

将内联或已取得的 `SkillDefinition` 传给 `SkillExtensionDetail`，即可查看 Skill 名称、描述、正文和资源。Markdown 文件会渲染为格式化内容，文本资源支持按需读取；图片资源可预览，其他二进制资源可下载。组件不会自动获取远程资源，内容由定义中的 `text`、`binary` 或惰性读取器提供。

下面的示例包含正文、文本资源和图片资源，不需要导入或访问 GitHub。图片预览要求提供有效的二进制图片内容和 `image/*` 类型的 `mimeType`。

<demo
  vue="../../demos/skill-extension-detail/basic.vue"
  title="查看 Skill 详情"
  description="浏览 Skill 文件树、说明正文、文本资源和图片资源。"
/>

## 编辑、管理与保存 Skill

`SkillExtensionDetail` 默认使用 `mode="view"`。传入 `mode="edit"` 后可以编辑 Skill 正文和文本资源，并使用文件树新增、删除、重命名文件或文件夹。二进制资源保持只读。

```vue
<tr-skill-extension-detail mode="edit" :definition="definition" @save="handleSave" />
```

点击“编辑”后，Markdown 默认进入可视化编辑，也可以切换到源码模式；其他文本文件进入文本编辑框。点击“保存”或完成文件树操作时，组件通过 `save` 发出新的 `SkillDefinition`。应用负责持久化并将保存后的定义传回组件；如果持久化失败，应用应显示错误并保留可恢复的状态。

示例默认选中 `SKILL.md`，按下面步骤验证保存和恢复：

1. 点击正文右侧“编辑”，修改内容并点击“保存”；等待“已保存到当前示例 Storage”的提示。
2. 在文件树中选择一个目录，打开操作菜单并选择“新增文件夹”；输入名称并点击“确定”。确认新建文件夹时组件会发出 `save`，Demo 会自动保存更新后的定义，不需要再点正文编辑器里的“保存”。
3. 等待保存成功提示，再点击“从 Storage 重新读取”；确认修改后的正文和新建目录仍在。

示例使用 Memory Storage，刷新整页会重置；真实应用应替换为自己的持久化实现。Demo 也展示了如何处理保存和读取失败，以及如何监听 `file-action`。

<demo
  vue="../../demos/skill-extension-detail/editing.vue"
  title="编辑并恢复 Skill"
  description="编辑正文、创建空目录，保存到 Memory Storage 后重新读取。"
/>

`file-action` 用于获知文件树发生了什么，适合审计、刷新外部 UI 或响应业务逻辑；它不替代 `save`。需要统一保存编辑内容和文件树变更时，在 `save` 中处理即可。`SkillDefinition.directories` 用于显式保留目录路径，常用于空目录。

Loader 和 Storage 的完整闭环见 [导入和保存 Skill](../tools/skill.md#导入和保存-skill)。需要将 Skill 接入模型请求时，可继续阅读 [Vue skillPlugin（按轮）](../tools/skill.md#vue-skillplugin)或[按轮接入指南](../tools/skill.md#skill-turn)。

如果当前文件有未保存修改，切换文件或执行文件树操作会先询问如何处理。桌面宽度下可以选择“取消”“放弃修改”或“保存并切换”；视口宽度不超过 450px 时，底部显示“放弃修改”和“保存并切换”。窄屏右上角 × 会取消当前操作并保留草稿，390px 下有对应测试。

## 导入 Skill

### 从本地文件夹导入

`source="local"` 接受包含根目录 `SKILL.md` 的文件夹。可以选择或拖入文件夹；解析成功后点击“确定”才触发 `submit`。默认文件总大小上限为 10 MB，可通过 `max-upload-size` 调整。

本地表单的选择和拖放都只提供文件列表，因此空目录不会导入。

若需保留显式空目录，可使用 Kit 的浏览器 `directoryHandle`（见[浏览器加载](../tools/skill.md#浏览器加载）；Node Loader 可保留可见空目录，但会跳过点开头目录（如 `.config`，见 [Node.js 加载和存储](../tools/skill.md#node-js-加载和存储)）。

可准备下面的目录体验 Demo。选择或拖入 `example-skill`，等待校验成功后点击“确定”；详情文件树应出现 `SKILL.md` 和 `references/style.md`，打开两项分别查看正文和资源。

```text
example-skill/
├── SKILL.md
└── references/
    └── style.md
```

`example-skill/SKILL.md`：

```md
---
name: example-skill
description: 用于试用 Skill 导入。
---

# 使用说明

请总结输入文档的要点。
```

`example-skill/references/style.md`：

```md
# 写作规范

使用简洁、清晰的语言。
```

<demo
  vue="../../demos/skill-import-form/local-import.vue"
  title="本地文件夹与默认解析器"
  description="选择或拖入 Skill 文件夹，确认后在详情文件树中查看正文和资源。"
/>

浏览器 `directoryHandle`、GitHub、归档和 Node Loader 的目录保留规则见下方[各导入入口的空目录支持](#各导入入口的空目录支持)；Kit 的浏览器目录加载和 Node 文件系统 Loader 用法见[浏览器加载](../tools/skill.md#浏览器加载)及[Node.js 加载和存储](../tools/skill.md#node-js-加载和存储)。

### 从 GitHub 导入

`source="github"` 要求 URL 指向包含 `SKILL.md` 的 Skill 子目录，接受 GitHub `tree` 目录地址或直接指向该目录下 `SKILL.md` 的 `blob` 文件地址。例如：

```text
https://github.com/owner/repo/tree/main/skills/demo
https://github.com/owner/repo/blob/main/skills/demo/SKILL.md
```

URL 必须在仓库真实分支、标签或 commit SHA 后继续包含 Skill 子目录；因此仓库根目录的 `tree/main` 和根目录入口文件的 `blob/main/SKILL.md` 会被拒绝。对于名称包含 `/` 的分支，分支名会整体作为 ref 匹配，不能把分支名剩余部分误当成 Skill 子目录。解析和下载需要访问 GitHub。GitHub Loader 只读取文件，不返回空目录；此外，遍历 Skill 内容时会跳过名称以点开头的子目录，例如 `.config`，因此 `.config/settings.json` 等目录内资源也会被静默忽略。各入口的空目录差异见下方[各导入入口的空目录支持](#各导入入口的空目录支持)。若直接使用 Kit GitHub Loader，见 [GitHub 加载](../tools/skill.md#github-加载)。

<demo
  vue="../../demos/skill-import-form/github-import.vue"
  title="从 GitHub 地址导入并查看"
  description="导入成功后查看 Skill 正文和资源。"
/>

### 从压缩包导入

`source="archive"` 时，选择或拖入 Skill 压缩包，解析成功后点击“确定”提交。可[下载 Skill 示例压缩包](/skill-import-example.zip)体验下方 Demo；支持的格式、入口文件和限制见[归档格式、布局与限制](#归档格式、布局与限制)。

#### 归档格式、布局与限制

Kit 归档 Loader 支持 `.zip`、`.tar`、`.tar.gz` 和 `.tgz`。默认入口文件为 `SKILL.md`；直接使用 Kit Loader 时可通过 `entryFile` 指定其他入口文件（例如 `ENTRY.md`），根目录或唯一顶层目录的布局规则同样适用于配置后的入口文件。

通过 `SkillImportForm` 导入时，`max-upload-size` 默认是 10 MiB，同时限制压缩包文件本身的大小；默认 Kit resolver 也将该值作为解压内容上限。因此表单默认最多接收 10 MiB 的压缩包，并将解压内容限制在 10 MiB。默认有效文件数上限为 10,000，归档总条目另有 10,000 项硬上限。只有直接调用 Kit `loadSkill({ source: 'archive', file })` 且未单独设置 `maxArchiveSize` 时，压缩输入上限才默认为 `maxUncompressedSize` 加 10 MiB（默认 `maxUncompressedSize` 为 10 MiB，因此压缩输入上限为 20 MiB）。包含 `__MACOSX` 路径段的条目和 `.DS_Store` 元数据会被过滤。

归档目录可以直接在根目录包含入口文件，也可以只包一层目录：

```text
根目录入口
├── SKILL.md
└── references/
    └── 说明.md

单层包装目录入口
example-skill/
├── SKILL.md
└── references/
    └── 说明.md
```

<demo
  vue="../../demos/skill-import-form/archive-import.vue"
  title="导入 Skill 压缩包"
  description="选择或拖入归档，解析成功后点击确定查看 Skill 定义。"
/>

### 各导入入口的空目录支持

| 入口                             | 空目录行为                                                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `SkillImportForm source="local"` | 选择和拖放都只提供文件列表，不能保留空目录。                                                                                                   |
| 浏览器 Kit `directoryHandle`     | 可以枚举目录并保留目录结构，适合需要空目录的场景。                                                                                             |
| GitHub Loader                    | 只读取文件，不返回空目录。                                                                                                                     |
| 归档 Loader                      | 归档中显式列出且没有子文件的目录会保留；有资源文件的目录由资源路径表示。包含 `__MACOSX` 路径段的条目和 `.DS_Store` 元数据会被过滤。            |
| Node 文件系统 Loader             | 可以保留可见的空目录；会跳过点开头目录（如 `.config`），并默认忽略 `node_modules`。`ignoredDirectories` 可调整忽略目录，但不会取消点目录过滤。 |

`directories` 保存和恢复规则见 [SkillDefinition 目录说明](../tools/skill.md#skilldefinition)；浏览器目录句柄的加载示例见[浏览器加载](../tools/skill.md#浏览器加载)。Node Loader 的忽略规则也适用于通过它导入的 Skill。

## 进阶解析配置

### 归档解析器配置

自定义归档 resolver 收到 `{ source: 'archive', file, maxUncompressedSize }`，应遵守传入的展开上限。Kit 的 `maxArchiveSize`、`maxUncompressedSize` 和 `maxFileCount` 配置及其他限制见 [归档加载](../tools/skill.md#归档加载)。

### GitHub ref 解析与重试

默认解析器会查询仓库真实的分支和标签，并按最长匹配从 GitHub URL 中识别 `ref` 与 Skill 目录边界；40 位 commit SHA 可直接作为 `ref`。分支和标签 refs 会并行查询；每个 refs API 请求最多尝试 5 次（包括首次请求，即最多重试 4 次），网络错误、HTTP 429 和 5xx 会重试，间隔从 200 ms 起按指数增长。其他状态错误会显示在导入表单中。链接格式和权限错误可先检查仓库、分支/标签及目录路径。

### 自定义解析器与超时

自定义 `resolve-skill` 接收规范化后的 `SkillImportFormInput`，其中 GitHub 输入包含原始 `url` 和解析出的 `repo`，不包含 `ref` 或 `path`。失败时表单显示错误。本地文件夹和压缩包在选择文件后开始解析；解析成功后表单保留定义，等待用户点击“确定”才发出 `submit`。GitHub 地址在用户点击“导入”后开始解析，成功后直接发出 `submit`。

如果自定义 GitHub resolver 调用 Kit 的 `loadSkill`，需要先从 URL 中确定仓库实际的 `ref` 和 Skill 目录 `path`。例如 `tree/main/skills/demo` 中，`ref` 是 `main`，`path` 是 `skills/demo`；若分支名包含 `/`，不能固定按某一段切分，应像默认 resolver 一样匹配仓库真实 refs。Kit 接收的参数形状如下：

```ts
import { loadSkill } from '@opentiny/tiny-robot-kit'

const skill = await loadSkill({
  source: 'github',
  repo: 'owner/repo',
  ref: 'main',
  path: 'skills/demo',
})
```

本地 resolver 收到 `{ source: 'local', files }`。各输入的完整类型见下方 API。

下面的 Demo 使用可手动完成的本地 Promise 展示解析中、成功、失败和重试，不依赖网络。失败后可以再次点击导入；外部“重置示例”会清空结果。

<demo
  vue="../../demos/skill-import-form/resolver-states.vue"
  title="自定义解析状态与重试"
  description="控制解析结果，观察加载、错误、成功和再次尝试。"
/>

默认解析超时为 30 秒，可通过 `resolve-timeout` 调整；设为 `0` 表示不超时。超时后组件停止等待并忽略晚到结果，但不会取消已发出的请求。切换 `source` 会清空组件内的文件选择、GitHub 地址和错误；容器关闭后若任务仍要继续，应用应自行持有任务并提供后续通知。组件卸载后不再显示解析反馈。

## 可访问性与设计约束

本地文件选择区支持键盘访问；移除文件夹后焦点回到上传入口。GitHub 地址无效时输入框会标记错误并获得焦点，解析错误以可见提示呈现。解析期间提交按钮不可用，用户可以在失败后修改输入并重试。

查看模式下，文件树中的文件和文件夹按钮支持键盘操作；内容预览区域可聚焦并在自身区域内滚动，适合阅读和复制长文本。不要把预览区域的 Ctrl+A/Command+A 当作“只选正文”的契约；需要精确编辑或全选正文时，请切换到源码编辑或文本编辑控件。文件树和内容预览区域在自身区域内滚动，不会无限拉长详情。文件浏览区域默认最小高度为 `500px`、最大高度为 `600px`，可用下方 CSS 变量调整。导入器将 YAML 头部解析为名称和描述，因此此处展示的是 `instructions` 正文。资源路径允许换行。查看模式下详情只展示内容；页面或弹窗的标题、关闭按钮、焦点返回和持久化由宿主及应用负责。

## API

组件和以下类型均从 `@opentiny/tiny-robot` 导入；示例使用 `TrSkillImportForm`、`TrSkillExtensionDetail` 及对应的 `<tr-skill-import-form>`、`<tr-skill-extension-detail>` 标签。组件没有公开 Expose 方法。

### SkillImportForm

#### Props

| 属性名            | 说明                                                                                                    | 类型                    | 默认值              | 必填 |
| ----------------- | ------------------------------------------------------------------------------------------------------- | ----------------------- | ------------------- | ---- |
| `source`          | 导入来源；切换时重置组件内的草稿、解析结果和错误。                                                      | `SkillImportFormSource` | `'local'`           | 否   |
| `max-upload-size` | 文件夹文件总大小及所选压缩包大小上限；默认 Kit 解析器也将其作为解压内容上限。自定义解析器应遵守传入值。 | `number`                | `10485760`（10 MB） | 否   |
| `resolve-timeout` | 解析超时毫秒数；`0` 表示不超时。超时不取消在途请求，但组件会忽略其晚到结果。                            | `number`                | `30000`（30 秒）    | 否   |
| `resolve-skill`   | 自定义异步解析器；未提供时使用 kit 默认解析器，并在线解析 GitHub URL 中的真实 ref 与目录边界。          | `SkillResolver`         | kit 默认解析器      | 否   |

#### Events

| 事件名   | 触发时机                                                                                   | 回调参数                                |
| -------- | ------------------------------------------------------------------------------------------ | --------------------------------------- |
| `submit` | 本地文件夹或压缩包解析成功且用户点击“确定”，或 GitHub 地址解析成功后；应用需自行保存定义。 | `(definition: SkillDefinition) => void` |
| `cancel` | 用户在本地文件夹或压缩包导入界面点击“取消”时；组件不自行关闭宿主或清空草稿。               | `() => void`                            |

#### CSS Variables

| 变量名                                      | 说明                                         | 默认值                                 |
| ------------------------------------------- | -------------------------------------------- | -------------------------------------- |
| `--tr-skill-import-form-primary-color`      | 导入表单的强调色；未设置时跟随主题主文本色。 | `var(--tr-text-primary, #191919)`      |
| `--tr-skill-import-form-primary-text-color` | 导入表单主按钮的文字色。                     | `var(--tr-container-bg-default, #fff)` |

#### Types

| 类型名                    | 类型或签名 | 说明                                                       |
| ------------------------- | ---------- | ---------------------------------------------------------- |
| `SkillFileKind`           | union      | `'text' \| 'binary'`。                                     |
| `SkillResourceDescriptor` | union      | 资源路径、标识、元数据及按种类区分的内容读取方式。         |
| `SkillDefinition`         | interface  | 解析完成的 Skill 定义。                                    |
| `SkillImportFormSource`   | union      | `'local' \| 'archive' \| 'github'`。                       |
| `SkillImportFormInput`    | union      | 解析器收到的本地文件、归档文件，或 GitHub URL 与仓库标识。 |
| `SkillResolver`           | function   | 接收 `SkillImportFormInput`，异步返回 `SkillDefinition`。  |
| `SkillImportFormProps`    | interface  | 导入组件的公开 Props。                                     |
| `SkillImportFormEmits`    | interface  | `submit` 和 `cancel` 的公开事件签名。                      |

以下是 `SkillDefinition`、`SkillImportFormInput` 与 `SkillResolver` 的完整定义：

```ts
interface SkillDefinition {
  name: string
  description: string
  instructions: string
  resources?: SkillResourceDescriptor[]
  directories?: string[]
  metadata?: Record<string, unknown>
}

type SkillImportFormInput =
  | { source: 'local'; files: File[] }
  | { source: 'archive'; file: File; maxUncompressedSize: number }
  | { source: 'github'; url: string; repo: string }

type SkillResolver = (input: SkillImportFormInput) => Promise<SkillDefinition>
```

`SkillResourceDescriptor` 的公共字段与按种类区分的内容要求如下。资源需要稳定的 `resourceId` 和相对路径 `path`；文本资源至少提供 `text` 或 `readText()`，二进制资源至少提供 `binary` 或 `readBinary()`。两种资源均可补充另一种内容表示。

| 字段                    | 类型                                       | 说明                     | 必填         |
| ----------------------- | ------------------------------------------ | ------------------------ | ------------ |
| `path`                  | `string`                                   | 资源相对路径。           | 是           |
| `kind`                  | `SkillFileKind`                            | 文本或二进制种类。       | 是           |
| `resourceId`            | `string`                                   | 稳定的资源标识。         | 是           |
| `text` / `readText`     | `string` / `() => Promise<string>`         | 文本资源至少提供一种。   | 文本资源是   |
| `binary` / `readBinary` | `Uint8Array` / `() => Promise<Uint8Array>` | 二进制资源至少提供一种。 | 二进制资源是 |
| `mimeType`              | `string`                                   | MIME 类型。              | 否           |
| `size`                  | `number`                                   | 文件大小，字节。         | 否           |
| `lastModified`          | `number`                                   | 最后修改时间数值。       | 否           |
| `metadata`              | `Record<string, unknown>`                  | 附加元数据。             | 否           |

### SkillExtensionDetail

#### Props

| 属性名       | 说明                                                       | 类型               | 默认值   | 必填 |
| ------------ | ---------------------------------------------------------- | ------------------ | -------- | ---- |
| `definition` | 要展示的完整 Skill 定义；组件不加载或修改它。              | `SkillDefinition`  | —        | 是   |
| `updated-at` | 已格式化的更新时间文本；未提供时不显示。                   | `string`           | —        | 否   |
| `mode`       | 详情模式。`view` 只查看；`edit` 显示编辑和文件树操作入口。 | `'view' \| 'edit'` | `'view'` | 否   |

#### Types

| 类型名                       | 类型或签名 | 说明                                                                                 |
| ---------------------------- | ---------- | ------------------------------------------------------------------------------------ |
| `SkillExtensionDetailProps`  | interface  | 详情的公开 Props。                                                                   |
| `SkillFileActionType`        | union      | `'create-file' \| 'create-folder' \| 'delete-file' \| 'delete-folder' \| 'rename'`。 |
| `SkillFileAction`            | interface  | 文件树操作的完整载荷：`type`、`target`、`path` 和可选的 `nextPath`。                 |
| `SkillResourceDescriptor`    | union      | 资源文件描述，区分文本/二进制内容，并支持直接或懒加载读取。                          |
| `SkillExtensionDetailSlots`  | interface  | Skill 详情组件插槽的类型。                                                           |
| `SkillVisualEditorSlotProps` | interface  | 可视化编辑器插槽接收的草稿、当前文件路径和更新方法。                                 |

#### Slots

| 插槽名          | 说明                                                           | 作用域参数                   |
| --------------- | -------------------------------------------------------------- | ---------------------------- |
| `visual-editor` | 自定义 Markdown 可视化编辑器；未提供时使用内置 Tiptap 编辑器。 | `SkillVisualEditorSlotProps` |

`visual-editor` 插槽参数：

```ts
interface SkillVisualEditorSlotProps {
  content: string
  filePath: string
  updateContent: (content: string) => void
}
```

在已启用编辑的详情组件中，可用 `visual-editor` 插槽替换内置可视化编辑器。插槽需要把编辑器内容写回 `updateContent`；`filePath` 用于判断当前编辑的是哪个文件：

```vue
<tr-skill-extension-detail mode="edit" :definition="definition" @save="handleSave">
  <template #visual-editor="{ content, filePath, updateContent }">
    <MyMarkdownEditor :file-path="filePath" :model-value="content" @update:model-value="updateContent" />
  </template>
</tr-skill-extension-detail>
```

文件树操作事件的载荷示例：

```ts
interface SkillFileAction {
  type: SkillFileActionType
  target: 'file' | 'folder'
  path: string
  nextPath?: string
}
```

例如重命名文件时，`file-action` 的载荷是：

```ts
const action: SkillFileAction = {
  type: 'rename',
  target: 'file',
  path: 'references/style.md',
  nextPath: 'references/writing-style.md',
}
```

#### Events

| 事件名        | 什么时候触发                                                                                                                            | 参数                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `save`        | 编辑内容或文件树操作产生新定义时；应用应保存定义并更新传入的 `definition`。                                                             | `(definition: SkillDefinition) => void` |
| `file-action` | 用户执行新增、删除或重命名文件/文件夹后触发；组件同时通过 `save` 提供更新后的定义。该事件用于获知操作，持久化仍由应用在 `save` 中完成。 | `(action: SkillFileAction) => void`     |

文件树中的文件夹支持新增文件夹、新增文件、删除和重命名；文件支持删除和重命名。名称只能包含英文字母、数字、下划线、中划线和点号；新增文本文件及文本文件重命名仅支持 `.md`、`.txt`、`.json` 后缀。删除操作会显示危险色菜单项，根目录 `SKILL.md` 不提供这些操作。文件树操作会立即反映在组件中，并通过 `save` 事件提供更新后的定义，同时通过 `file-action` 事件通知业务。删除目录中的最后一个文件不会自动删除该目录；`directories` 可显式保留这一目录项。

`updated-at` 只展示传入文本，不自行格式化日期。选择资源文件时，组件会读取定义提供的内容；Markdown 文本按格式化内容显示，其他文本显示为纯文本，图片可预览，其他二进制文件提供下载。图片预览要求二进制内容有效且 `mimeType` 以 `image/` 开头；二进制资源缺少图片 MIME 类型时不会强制预览，而是提供下载。

#### CSS Variables

| 变量名                                           | 说明                                                 | 默认值  |
| ------------------------------------------------ | ---------------------------------------------------- | ------- |
| `--tr-skill-extension-detail-content-min-height` | 文件浏览区域的最小高度，避免切换到编辑态时页面跳动。 | `500px` |
| `--tr-skill-extension-detail-content-max-height` | 文件浏览区域（目录树和内容预览）的最大高度。         | `600px` |

开发者可在组件或外层容器上设置此变量，例如：

```vue
<tr-skill-extension-detail
  :definition="definition"
  style="--tr-skill-extension-detail-content-min-height: 500px; --tr-skill-extension-detail-content-max-height: 600px"
/>
```
