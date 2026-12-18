# 原生 JS Web Component 示例

使用 JavaScript 与 Vite 8，通过真实候选包运行 `tr-chat`。页面提供本地聊天、属性配置、Runtime 延后接入、浮窗状态和卸载重挂。

## 启动

使用 Node 22（至少 22.12）和 pnpm 10.34.5。在 TinyRobot SDK 检出根目录运行：

```sh
TR_CHAT_DEMO_DIR=/path/to/demo-checkout pnpm dev:wc-examples --project=js
```

打开 `http://127.0.0.1:4327`。保持同一 demo 检出路径运行 `pnpm prepare:wc-examples --project=js`，即可安装新的候选包并自动刷新开发服务。

## 能力页面

左侧导航切换属性与事件、Runtime 接入、浮窗状态、公开方法、普通 Slot、Scoped Slot 和 Bubble 正文七个演示。可直接在地址后添加 `#/basic/props`、`#/basic/runtime`、`#/basic/floating`、`#/basic/methods`、`#/content/ordinary-slots`、`#/content/scoped-slots`、`#/content/bubble-content`；刷新及浏览器前进后退保留当前能力。切页销毁旧视图，重新进入时从初始状态开始。

## 接入代码

直接创建 DOM 元素，在连接前设置属性和事件监听；连接后的属性更新通过 DOM 对象完成。

- [src/main.js](src/main.js)：创建展示框架，按能力目录选择挂载函数，切页前清理旧页面。
- [src/chat-preview.js](src/chat-preview.js)：原生 DOM 属性赋值、事件监听与 Runtime 清理。
- [src/demos/](src/demos/)：六个独立能力页，返回各自的清理函数。
- [src/runtime.js](src/runtime.js)：通过 `createChatRuntime()` 创建本地 Runtime，卸载时调用 `dispose()` 统一释放。
- [共享展示框架](../web-component-shared/README.md)：布局、导航、能力目录、地址处理和共享数据。

布局模式切换会重新创建聊天组件，以保持浮窗从创建起受控；当前对话会清空。事件面板显示 DOM 事件名和参数数组，例如 `ready []`、`floating-state-update [{...}]`。

## 普通 Slot

`#/content/ordinary-slots` 使用 `tr-chat`、`tr-chat-ui` 的六个普通 Slot，分别提供欢迎说明、换题按钮、咨询主题、助手标识、输入区底部提示和右下角提示。

[src/demos/ordinary-slots.js](src/demos/ordinary-slots.js)在连接前创建具名容器并保存引用；文字更新、子节点切换和监听清理由 DOM API 完成。

每个开关标明 Slot 名称，可单独添加或移除对应内容，并修改说明、主题、标识和提示文字。初始只启用 `sender-header`；移除后相应输入区布局也会收起。通用用法与边界见[普通 Slot 文档](https://docs.opentiny.design/tiny-robot/web-component/customization#普通-slot)。

## Scoped Slot

`#/content/scoped-slots` 使用 `renderers` 定制页头、消息标记、Sender 按钮、输入框和欢迎区，读取组件上下文并调用操作。

[src/demos/scoped-slots.js](src/demos/scoped-slots.js)逐项配置 DOM Renderer，使用 `signal` 解除监听和订阅。

九个开关分别控制页头、欢迎区、消息前缀、消息状态、消息来源、草稿预览、自定义输入框、追问按钮和聚焦按钮。初始只启用 `layout-header`；可修改会话标题、欢迎标题、消息来源和追问内容，并卸载重挂。输入状态通过订阅更新当前视图；清理随 Renderer 的 `signal` 结束。完整接口见[Scoped Slot](https://docs.opentiny.design/tiny-robot/web-component/customization#scoped-slot-renderers)。

## 验证

在 SDK 检出根目录执行 `TR_CHAT_DEMO_DIR=/path/to/demo-checkout pnpm test:wc --project=js`，对安装候选包的副本运行类型检查、生产构建和 E2E。

统一命令、候选包来源、报告与能力范围见 [宿主验收工程](../../README.md#宿主验收工程)。
