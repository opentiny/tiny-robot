---
outline: [1, 3]
---

# QuickAssist 与 TrChat 联合实践

::: warning 实验性依赖
本页的联合示例使用实验性的 `tr-chat` Web Component。接入前请阅读 [TrChat 使用指南](/web-component/)中的稳定性说明。
:::

`QuickAssist`（`@opentiny/tiny-robot/vanilla`）负责页面级轻量 AI 触发、推荐问题、有限上下文采集与脱敏；`tr-chat` Web Component（`@opentiny/tiny-robot-chat/experimental`）负责完整的流式多轮对话、会话历史、模型切换、MCP 工具与悬浮/侧栏交互。两者均**不绑定前端技术栈**，可以组合接入原生 JS、React、Angular、Vue 等各类前端工作台。

> [!TIP]
> 在线示例无需 API Key。完整的原生 JS、React、Angular 工作台可独立运行，Vue 示例可在本页体验或独立运行。

## 在线体验：云运维工作台联动

体验以下 4 个典型动作：

1. **划词即问**：正向划选左侧正文（如「竞价计费」「最小权限原则」），点击「智能帮助」并选择推荐或手动输入，右侧 `<tr-chat>` 自动接收脱敏上下文并流式回复；
2. **指标卡片主动提问**：点击监控卡片上的「问 AI」，通过 `activate({ open: 'popover' })` 直接弹出带专属推荐的输入浮层；
3. **敏感区域拦截与脱敏**：尝试划选黄色敏感凭据区不会触发入口；业务上下文中的 `tenant-demo-4812` 已通过 `sanitizeContext` 替换为 `[已脱敏]`；
4. **面板收起自动展开**：点击右上角「收起 AI 助手」，再次划词或点「问 AI」提交，面板会自动展开并在输入区上方（`renderers['composer-before']`）展示引用上下文条。

<demo
  vue="../../demos/best-practices/quick-assist-tr-chat/QuickAssistTrChatDemo.vue"
  :vueFiles="[
    '../../demos/best-practices/quick-assist-tr-chat/QuickAssistTrChatDemo.vue',
    '../../demos/best-practices/quick-assist-tr-chat/bridge.ts',
    '../../demos/best-practices/quick-assist-tr-chat/mock-runtime.ts',
  ]"
  title="QuickAssist × tr-chat 联合工作台（Vue 3 内嵌示例）"
  description="划词、点击指标卡片主动激活、上下文脱敏并驱动 tr-chat 流式回复。"
/>

## 联合架构与数据流

跨技术栈落地的关键，是将两个组件的联动逻辑抽成一层**零框架依赖的桥接模块（Bridge）**，各框架宿主只负责组件挂载、面板显隐状态与生命周期释放：

```mermaid
flowchart LR
  A["业务页面（划词 / 指标卡片点击）"] --> B["QuickAssist（vanilla）"]
  B -->|"include/exclude 隔离 + sanitizeContext 脱敏 + buildPrompt"| C["adapter.submit(request)"]
  C --> D["QuickAssistChatBridge（纯 TS 桥接层）"]
  D -->|"1. 更新 composer-before 引用条"| E["宿主状态"]
  D -->|"2. openPanel() + whenTrChatReady(chat)"| F["tr-chat Web Component"]
  D -->|"3. processing 时 abort() + chat.send() + focusInput()"| F
  F --> G["ChatRuntime（本地流式模拟 / 真实大模型 + MCP）"]
```

## 联合接入的 5 个关键要点

### 1. Light DOM 选区防误触（`shadowRoot: false`）

`tr-chat` 与 `tr-chat-ui` 在 Light DOM 中渲染，对话气泡和历史列表里的文本同样属于当前 `Document`。如果不限制作用范围，用户在 AI 回复中划选复制文字会再次触发 QuickAssist。

最佳实践是同时使用 `include` 圈定业务正文区域，并在 `exclude` 中显式排除聊天元素与浮窗弹窗：

```ts
const quickAssist = createQuickAssist({
  include: ['[data-qa-scope]'],
  exclude: [
    'tr-chat',
    'tr-chat-ui',
    '.assistant-history',
    '.assistant-launcher',
    '[data-sensitive]',
    '[data-ai-selection="false"]',
  ],
  adapter,
})
```

### 2. 面板冷启动与 `whenTrChatReady` 时序

业务工作台中 `tr-chat` 通常默认收起（例如隐藏在悬浮窗或侧边抽屉中）。在未就绪前调用 `chat.send()` 会抛出 `tr-chat is not ready` 错误。桥接层在提交入口先绑定当前运行时、会话 ID 和导航 revision（包括切走又切回），每次异步面板展开、就绪和停止生成后检查目标未改变。宿主必须提供 `getRuntime`，即使面板尚未挂载也能取得当前 Runtime；不要等面板挂载后再推断目标。自定义 Runtime 必须提供 `conversationNavigationRevision`（初始值为非负安全整数），每次会话切换（包括 A→B→A，以及显式创建并切换到新会话）都必须同步递增 1；使用 `useChatRuntimeFromConversation` 创建的 Runtime 已满足此要求。缺少有效 revision 时，桥接层会在面板打开前拒绝提交并提示接入配置错误，不应通过重试绕过。下面以共享辅助函数展示接入方式：

```ts
await submitToBoundConversation({
  getRuntime: () => ownedRuntime.runtime, // 必须先有宿主 Runtime，而非打开面板后取得
  getChatElement,
  openPanel: openChatPanel,
  waitForElement: () => waitForChatElement(getChatElement),
  ready: whenTrChatReady,
  beforeSend: () => updateContextSummary(request), // 更新宿主上下文条
  text: request.prompt,
})
```

### 3. 上下文脱敏与 `buildPrompt` 构造

QuickAssist 默认生成的 `request.prompt` 等于 `suggestion?.prompt ?? query`，**不会自动拼接选中的原文 `context.text`**，且默认不会自动替换业务敏感编号。生产接入时应成对配置：

- `sanitizeContext`：统一清洗 `text`、`selection.text`、`nearbyText` 与 `businessContext` 中的敏感标识（例如租户 ID、密钥）；
- `buildPrompt`：将脱敏后的模块信息、选中片段与用户提问组织成结构化文本，同时通过 `renderers['composer-before']` 在输入区上方展示轻量引用条（浮窗模式下界面会 Teleport 至 `body`，使用 `renderers['composer-before']` 在常规与浮窗模式下均能稳定渲染）。

### 4. 正在流式生成时的并发处理

如果用户在上一个回答尚未结束（`runtime.activeConversation.value?.requestState === 'processing'`）时再次划词提交，直接调用 `chat.send()` 会因为回合未结束而返回 `false`。桥接层应明确处理策略，并且只在目标仍有效时中止生成：

```ts
// runtime 在提交入口绑定，不在等待完成后重新读取
if (runtime?.activeConversation.value?.requestState === 'processing') {
  // 策略 A：中止当前生成并发送新问题（默认）
  await runtime.actions.abort?.()
  // 再次校验绑定目标及导航 revision 后才发送
  // 策略 B：或调用 await runtime.actions.createConversation() 在新会话中提问
}
```

### 5. 层级、主题联动与双生命周期释放

- **层级**：QuickAssist 浮层默认 `z-index: 1500`，天然高于 `tr-chat` 浮窗（`1000`）与历史弹窗（`1001`）。
- **主题同步**：QuickAssist 与 `tr-chat` 默认都监听 `html[data-tr-color-mode="light" | "dark"]`，宿主只需维护同一属性即可让两者同步切换明暗色。
- **双生命周期释放**：路由切换时调用 `quickAssist.close()`；宿主卸载时成对执行 `quickAssist.destroy()` 与 `await ownedRuntime.dispose()`。

## 通用桥接层参考实现

纯 TypeScript 桥接代码可用于原生 JS、React、Angular 或 Vue 项目。请将 [`quick-assist-bridge.ts`](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-react/src/chat/quick-assist-bridge.ts)、[`bound-submit.ts`](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-react/src/chat/bound-submit.ts)、[`quick-assist-context.ts`](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-react/src/chat/quick-assist-context.ts) 三个文件一并复制到同一目录；宿主创建 Runtime 后提供 `getRuntime`，不能只提供尚未挂载的聊天元素。反馈仅由最近一次提交更新，较早提交失败不会覆盖新的提交状态。

## 原生 HTML 接入

原生 JS 示例的 [bridge](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-js/src/chat/quick-assist-bridge.ts) 与 [bound-submit](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-js/src/chat/bound-submit.ts) 提供完整的可运行接入实现，包括导航校验、脱敏和发送失败处理。使用下方 **1.1.1** 示例依赖，而不是混用旧版全局脚本。

## 可独立运行的示例工程

三个独立应用使用相同的 Runtime 配置方式。未设置模型服务时使用本地流式演示数据；配置密钥或代理地址后接入真实模型。工作台源码展示各宿主如何挂载 QuickAssist 并驱动聊天。

| 技术栈         | 示例项目                                                                                            | 工作台源码                                                                                                                                | 开发访问地址                      |
| -------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 原生 JS + Vite | [项目目录](https://github.com/opentiny/tiny-robot/tree/release/v1.1.x/examples/tr-chat-app-js)      | [页面源码](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-js/src/pages/workspace-page.ts)                | `http://127.0.0.1:4347/workspace` |
| Angular 20     | [项目目录](https://github.com/opentiny/tiny-robot/tree/release/v1.1.x/examples/tr-chat-app-angular) | [页面源码](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-angular/src/pages/workspace-page.component.ts) | `http://127.0.0.1:4348/workspace` |
| React 19       | [项目目录](https://github.com/opentiny/tiny-robot/tree/release/v1.1.x/examples/tr-chat-app-react)   | [页面源码](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-react/src/pages/workspace-page.tsx)            | `http://127.0.0.1:4349/workspace` |
| Vue 3          | [项目目录](https://github.com/opentiny/tiny-robot/tree/release/v1.1.x/examples/tr-chat-app-vue)     | [页面源码](https://github.com/opentiny/tiny-robot/blob/release/v1.1.x/examples/tr-chat-app-vue/src/QuickAssistTrChatDemo.vue)             | `http://127.0.0.1:4350/`          |

四个示例使用已发布的 TinyRobot 1.1.1，均可在无 API Key 的情况下运行。使用 Node.js 22.12 或更高的 22.x 版本和 pnpm 10.34.5，在仓库根目录执行以下命令。体验其他框架时替换示例目录，并打开表中对应地址。

```sh
cd examples/tr-chat-app-vue
pnpm install
pnpm dev
```

### 快速切换到真实大模型

在原生 JS、Angular 或 React 示例目录中复制 `.env.example` 为 `.env`，填写至少一个服务密钥或自有后端代理地址，重启 `pnpm dev` 即可自动从「本地演示模式」切换为真实模型服务：

> **安全提示：** `VITE_*` 配置会进入客户端构建产物，浏览器用户可以读取。开发时仅使用短期、低权限测试密钥，不要提交 `.env` 或将带密钥的产物部署到公网；生产环境应通过服务端代理保管模型服务密钥，客户端只配置代理地址。

```env
VITE_DEEPSEEK_API_KEY=你的开发密钥
# 或
VITE_ALIYUN_DASHSCOPE_KEY=你的开发密钥
# 或配置免前端密钥的后端转发地址
VITE_DEEPSEEK_API_URL=/api/deepseek/chat/completions
```

提交入口应绑定运行时、会话 ID 和导航 revision；等待面板、就绪或停止生成期间发生切换（包括切走再切回）则停止并提示重新提交。模拟历史使用独立存储命名空间，不读取此前混合历史；真实模型模式仅保留当前运行时会话，刷新不恢复旧历史，以免未经选择将旧账号/服务上下文发送给新服务。Vue 演示仅保留当前运行时会话，不读取旧混合存储。

## 本地回归验证（无模型网络请求）

在仓库根目录安装工作区依赖并安装 Playwright Chromium（`pnpm -F tiny-robot-test exec playwright install chromium`），在四个独立示例中安装依赖。以 Node.js 22 构建四个示例并运行冒烟脚本：

```sh
# 显式覆盖本地 .env 中的模型配置，保证只使用本地演示回复
export VITE_QWEN_API_URL= VITE_DEEPSEEK_API_URL=
export VITE_ALIYUN_DASHSCOPE_KEY= VITE_DEEPSEEK_API_KEY=
for app in js react angular vue; do
  (cd "examples/tr-chat-app-$app" && pnpm type-check && pnpm build) || exit 1
done
node examples/verify-quick-assist-tr-chat.cjs || exit 1
for app in js react angular vue; do
  APP="$app" node --experimental-strip-types --test examples/verify-bound-submit.test.mjs || exit 1
done
node --test examples/verify-floating-assistant-recipe.test.mjs
```

脚本仅启动本机临时静态服务和 Chromium，阻止所有非本机请求，放慢本地模拟流式回复以稳定覆盖生成中二次划词。每个技术栈检查首次请求已进入 processing、第二次划词中止第一轮并在同一会话完成第二轮，且没有重复消息、未脱敏租户值、浏览器异常或外部请求。另模拟真实 abort 等待期间切换 A→B→A，检查旧请求停止且不会向任一会话追加错误消息。 再让较早的提交延迟失败、较新的会话先完成，检查不会留下过期错误提示或误写会话。需要时可设置 `QA_CHROME_PATH` 指定本机 Chrome 路径。 浮窗接入回归脚本按 React、Angular README 的复制清单创建独立的临时宿主，分别用 TypeScript 和 Angular 编译器校验，不读取模型配置。

## 相关文档

- [QuickAssist 智能帮助组件文档](/components/quick-assist)
- [TrChat Web Component 使用指南](/web-component/)
- [Runtime 创建与释放](/web-component/runtime)
- [Web Component 内容定制](/web-component/customization)
