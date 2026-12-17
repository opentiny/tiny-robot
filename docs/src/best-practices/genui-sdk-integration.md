---
outline: [1, 3]
pageClass: demo-container-page-bg
---

# TrChat 接入 GenUI SDK

GenUI（生成式 UI）让模型根据对话生成结构化界面描述，再由应用渲染为可交互界面。更多概念与 SDK 用法参见 [GenUI SDK 文档][genui-docs]。

在 TrChat 中接入 GenUI SDK，可以让模型根据对话生成表单等界面，并把用户在界面中的操作作为下一轮消息继续发送。

本文以订单查询表单为例，介绍如何在已有的 Chat 套件中接入提示词、Schema 渲染、能力开关和表单交互。示例覆盖表单生成和查询条件回传，已通过真实模型手动验证。

## 效果预览

![GenUI 订单查询表单接入完整流程](/genui-sdk-integration.gif)

本例完成“生成表单 → 填写提交 → 回传查询条件”的交互闭环。

## 开始前

运行配套示例需要 Node.js 22.12.0 或更高版本和 pnpm 10。本文验证的依赖基线如下；配套示例使用精确版本和锁文件，已有项目可在主版本范围内更新 TinyRobot 依赖：

| 依赖                             | 版本           |
| -------------------------------- | -------------- |
| TinyRobot 相关包                 | `1.0.1`        |
| `@opentiny/genui-sdk-core`       | `1.4.0`        |
| `@opentiny/tiny-schema-renderer` | `1.0.0-beta.6` |

本例未引入 `@opentiny/genui-sdk-vue`。

## 选择接入路径

- [运行完整示例](#运行完整示例)：克隆并启动配套项目。
- [接入已有 TrChat 项目](#接入已有-trchat-项目)：在现有项目中添加 GenUI 能力。

## 运行完整示例

克隆[完整示例项目][project]后，在项目根目录运行：

```bash
git clone --branch demo/trchat-genui-sdk-integration --single-branch https://github.com/opentiny/tiny-robot.git tiny-robot-genui-sdk-integration
cd tiny-robot-genui-sdk-integration
pnpm install
```

复制 `.env.example` 为 `.env.local`，填写所选模型的 API Key：阿里云百炼使用 `VITE_ALIYUN_DASHSCOPE_KEY`，DeepSeek 使用 `VITE_DEEPSEEK_API_KEY`，再运行 `pnpm dev`。

模型配置位于 [`src/App.vue`][app] 的 `modelProviders`；请选择账号可用且服务端支持的模型名称。修改环境变量后需重启 Vite。

自定义模型接口可选配置 `VITE_QWEN_API_URL` 和 `VITE_DEEPSEEK_API_URL`；高德 MCP 地址可选配置 `VITE_AMAP_MCP_URL`。本文的表单生成与提交只需要模型服务。

::: warning
以 `VITE_` 为前缀的变量会暴露给浏览器代码。浏览器直连适用于服务端支持 CORS 的本地验证场景；生产环境应由后端保管密钥并转发模型请求。
:::

## 接入已有 TrChat 项目

整体流程为：用户发送消息 → 插件补充本轮提示词 → 模型返回 Markdown 与 Schema → Chat 消息区渲染卡片 → 宿主将表单提交转换为下一轮消息。本例使用 `@opentiny/genui-sdk-core` 组织提示词和修复流式 JSON，使用 `@opentiny/tiny-schema-renderer` 展示通过校验的 Schema；更换渲染器时，需同步调整输出协议与校验规则。

以下步骤展示如何在已有或新建的 TrChat 项目中逐步接入 GenUI。新建项目可按第 1 步创建基础项目；已有项目跳过创建命令，保留现有模型配置，从核对依赖版本和安装 GenUI 依赖开始。

以下均为关键代码片段；未展示的导入、样式和完整实现以[配套示例项目][project]为准。

### 1. 准备项目并安装依赖

已有 TrChat 项目可跳过创建步骤；确认已通过 `useChatRuntime` 接入，且 TinyRobot 相关包版本一致，保留现有模型配置并确认基础聊天可用。新建项目使用 CLI，自动配置对应版本的 TinyRobot 依赖：

```bash
pnpm dlx @opentiny/tiny-robot-cli create tiny-robot-genui-chat
cd tiny-robot-genui-chat
pnpm install
```

新建项目需复制 `.env.example` 为 `.env.local`，配置模型并验证基础聊天。然后安装接入所需依赖；已有项目应选择与当前 TinyRobot 运行时版本一致的 `tiny-robot-kit`，下方命令按本文验证基线 `1.0.1` 编写：

```bash
pnpm add @opentiny/tiny-robot-kit@^1.0.1 @opentiny/genui-sdk-core@^1.4.0 @opentiny/tiny-schema-renderer@1.0.0-beta.6 markdown-it@^14.1.0
```

### 2. 配置 Bubble Schema 渲染

先明确 Bubble 要渲染的数据结构。本例使用根节点为 `Page` 的静态 Schema，节点仅包含 `componentName`、`props` 和 `children`；组件与属性通过白名单限制，规则见 [`src/genui/schema.ts`][schema]。

```json
{
  "componentName": "Page",
  "children": [{ "componentName": "h3", "children": "订单查询" }]
}
```

在 [`src/App.vue`][app] 的 `chatUi.bubble` 中注册内容解析和自定义渲染器。以下为核心配置片段：

需要在 `App.vue` 中引入 `splitContent`、`SchemaContent` 和 Vue 的 `markRaw`，并导入 `ChatMessageItem` 类型。对应实现分别位于 [`src/genui/schema.ts`][schema]、[`src/components/SchemaContent.vue`][schema-content] 和 [`src/genui/context.ts`][context]；`SchemaContent.vue` 通过 `queryContextKey` 获取表单提交上下文，宿主注入方式见第 4 步。

```ts
import { markRaw } from 'vue'
import { type ChatMessageItem } from '@opentiny/tiny-robot-chat'
import SchemaContent from './components/SchemaContent.vue'
import { splitContent } from './genui/schema'
```

```ts
bubble: {
  bubbleList: {
    contentRenderMode: 'split',
    contentResolver: message => {
      const source = message.state?.content ?? message.content
      if (typeof source !== 'string') return message.content
      return message.role === 'assistant'
        && (message as ChatMessageItem).metadata?.genuiEnabled === true
        ? splitContent(source)
        : source
    },
  },
  bubbleProvider: {
    contentRendererMatches: [{
      find: (message, content) =>
        (message as ChatMessageItem).metadata?.genuiEnabled === true
        && content.type === 'schema-json',
      renderer: markRaw(SchemaContent),
    }],
  },
},
```

`splitContent` 保留普通 Markdown，只将独立的 `schemaJson` 围栏拆分为卡片内容；Bubble 再将对应内容交给 [`SchemaContent.vue`][schema-content] 渲染。该组件调用 `@opentiny/tiny-schema-renderer` 展示通过校验的 Schema；此示例的类型补充见 [`src/schema-renderer.d.ts`][renderer-types]。

[`SchemaContent.vue`][schema-content] 负责界面展示和生成状态：

- 卡片布局应适应容器，长内容可滚动查看。
- 流式接收时用 `repairJson` 尝试解析当前内容，再由 `DeltaPatcher` 更新已有 Schema；无效片段会保留上一次有效界面。
- 消息结束后严格解析完整 JSON 并校验组件和属性白名单；若内容不完整则显示错误提示。
- 内容未完整生成或会话正在生成时禁用表单，防止提前提交。

生成期间不显示额外的状态文案，卡片保持稳定。完整实现及增量更新配置见 [`SchemaContent.vue`][schema-content]；回复是否启用 GenUI 由消息自身状态控制，具体开关接入见第 5 步。

### 3. 约定模型输出 Schema

渲染链路准备好后，再通过 [`src/genui/prompt.ts`][prompt] 中的 `genPrompt` 告诉模型输出符合上述协议的界面。`materials` 描述可用的 Vue 组件，`whiteList` 限定组件范围，`rules` 约定输出格式和表单字段；示例的配置结构如下：

```ts
import { genPrompt } from '@opentiny/genui-sdk-core'
import { components } from './schema'

const systemPrompt = genPrompt(
  {},
  {
    materials: [
      {
        data: {
          framework: 'Vue',
          materials: {
            components: components.map((component) => ({
              component,
              description: component === 'Page' ? '根节点' : '静态 HTML 元素',
              schema: { properties: [] },
            })),
          },
        },
      },
    ],
    examples: [],
    whiteList: components,
    rules: [
      '需要生成界面时输出独立的 schemaJson 围栏。',
      '仅使用白名单组件和静态属性。',
      '订单查询表单使用 form，并设置 data-action="order-query"。',
      '表单包含 keyword 字段（最多 80 个字符）和 status 字段；status 仅允许空字符串、pending 或 completed。',
      '提交按钮使用原生 button，并设置 type="submit"。',
    ],
  },
  undefined,
  {
    includeJsonSchema: false,
    includeSnippets: false,
    includeExamples: false,
    includeActions: false,
    includeAboutThis: false,
    includeBaseRules: false,
  },
)
```

插件在 `onBeforeRequest` 中将生成的提示词加入当前请求；示例还会根据本轮 GenUI 开关选择提示词，不将其写入会话历史。

普通说明使用 Markdown，界面使用独立的 `schemaJson` 代码块：

````markdown
下面是生成的界面：

```schemaJson
{
  "componentName": "Page",
  "children": [
    { "componentName": "h3", "children": "订单查询" }
  ]
}
```
````

订单表单还约定了以下字段：

| 项目         | 约定                                          |
| ------------ | --------------------------------------------- |
| 表单         | 原生 `form`，设置 `data-action="order-query"` |
| 关键词字段   | `keyword`，最多 80 个字符                     |
| 订单状态字段 | `status`，值为 `""`、`pending` 或 `completed` |
| 提交按钮     | 原生 `button`，设置 `type="submit"`           |

`schemaJson` 标记和表单字段属于本示例的接入约定，提示词、前端校验和渲染器必须遵循同一协议；示例复用模板的模型服务配置，没有额外实现 GenUI 专用后端接口。

### 4. 将表单提交接入下一轮对话

模型负责生成静态表单，提交事件由宿主处理。[`src/components/SchemaContent.vue`][schema-content] 捕获原生 `submit` 事件，将 `keyword` 去除首尾空白并截断至 80 个字符，同时校验 `status` 是否为允许值，再通过注入的 `queryContextKey` 发送条件；提交上下文定义在 [`src/genui/context.ts`][context]。

在 [`src/App.vue`][app] 中提供提交入口：

```ts
import { computed, provide } from 'vue'
import { queryContextKey } from './genui/context'

const busy = computed(() => runtime.activeConversation.value?.requestState === 'processing')

provide(queryContextKey, {
  busy,
  submit: (fields) =>
    runtime.actions.send({
      text: '提交订单查询：' + JSON.stringify(fields),
    }),
})
```

提交后，原有 TrChat 请求链路继续发送消息，模型根据条件回复。旧卡片在关闭 GenUI 后仍可提交；该操作发送普通用户消息，是否生成新界面取决于新一轮的开关状态。

### 5. 添加 GenUI 开关

最后在 [`src/App.vue`][app] 将输入区按钮与每轮请求关联。在原有 `useChatRuntime` 上注册插件，并保留模板的模型和 MCP 配置：

```ts
import { shallowRef } from 'vue'
import { createGenuiPlugin } from './genui/prompt'

const genuiEnabled = shallowRef(false)
const genuiPlugin = createGenuiPlugin(() => genuiEnabled.value)
const runtime = useChatRuntime({
  mcpServers,
  modelProviders,
  conversation: {
    useMessageOptions: { plugins: [genuiPlugin] },
  },
})
```

插件通过三个生命周期连接开关和模型回复：

| 生命周期            | 处理逻辑                                              |
| ------------------- | ----------------------------------------------------- |
| `onTurnStart`       | 将开关状态保存到本轮 `customContext`                  |
| `onBeforeRequest`   | 开启时补充 GenUI 提示词；关闭时要求普通 Markdown 回复 |
| `onCompletionChunk` | 将本轮状态写入回复的 `metadata.genuiEnabled`          |

提示词只补充到当前请求中。每轮固定状态，使工具续请求沿用同一能力设置；Bubble 根据消息自己的 `metadata.genuiEnabled` 判断是否解析和渲染 Schema，因此历史卡片保持原有展示。

仍在 `src/App.vue` 的 `chatUi` 配置中，通过 `ui.sender.toolbar` 追加输入区按钮：

```ts
sender: {
  toolbar: defaults => [
    ...defaults,
    {
      type: 'custom',
      id: 'genui',
      label: '生成式 UI',
      icon: IconGenerativeUi,
      active: genuiEnabled.value,
      disabled: busy.value,
      onClick: () => {
        if (!busy.value) genuiEnabled.value = !genuiEnabled.value
      },
    },
  ],
},
```

该配置位于 `computed<ChatUIOptions>` 中，`busy` 根据当前会话是否正在生成计算。按钮默认关闭，生成期间禁止切换，`...defaults` 保留原有工具栏按钮；`active` 负责按钮高亮，插件和 Bubble 渲染判断共同控制实际能力。

### 验证接入

在输入区启用“生成式 UI”，发送“生成一个订单查询表单，包含关键词、订单状态和提交按钮”。表单生成完成后填写关键词、选择订单状态并点击“提交查询”；成功时聊天记录会新增一条包含表单字段的用户消息，模型再根据这些条件回复。

### 替换为自己的业务表单

修改表单字段时，需要同步调整 [`src/genui/prompt.ts`][prompt] 中的生成规则、[`src/genui/schema.ts`][schema] 中的组件与属性校验，以及 [`src/components/SchemaContent.vue`][schema-content] 和宿主提交处理中的字段读取与校验。真实业务查询接口和表单值持久化由应用自行实现；本例仅支持白名单内的静态 HTML Schema，不支持表达式、方法、事件或外部资源。

## 参考文档

- [CLI 接入](../guide/cli-integration.md)：创建项目和配置运行时版本。
- [Chat 快速上手](../suites/quick-start.md)：了解基础接入流程。
- [界面与交互配置](../suites/chat.md)：配置输入区按钮和消息渲染。
- [数据与逻辑配置](../suites/chat-runtime.md)：配置模型服务、会话和消息发送。
- [GenUI SDK 文档][genui-docs] · [源码仓库](https://github.com/opentiny/genui-sdk)。
- [独立 Schema 渲染器](https://github.com/opentiny/tiny-schema-renderer)。

[project]: https://github.com/opentiny/tiny-robot/tree/demo/trchat-genui-sdk-integration
[app]: https://github.com/opentiny/tiny-robot/blob/demo/trchat-genui-sdk-integration/src/App.vue
[prompt]: https://github.com/opentiny/tiny-robot/blob/demo/trchat-genui-sdk-integration/src/genui/prompt.ts
[schema]: https://github.com/opentiny/tiny-robot/blob/demo/trchat-genui-sdk-integration/src/genui/schema.ts
[schema-content]: https://github.com/opentiny/tiny-robot/blob/demo/trchat-genui-sdk-integration/src/components/SchemaContent.vue
[context]: https://github.com/opentiny/tiny-robot/blob/demo/trchat-genui-sdk-integration/src/genui/context.ts
[renderer-types]: https://github.com/opentiny/tiny-robot/blob/demo/trchat-genui-sdk-integration/src/schema-renderer.d.ts
[genui-docs]: https://opentiny.github.io/genui-sdk/
