# TrChat Web Component 应用示例

独立工作台应用演示如何用实验性的 `tr-chat` 接入聊天服务，以及如何在工作台里联动 QuickAssist。实验性接口的稳定性说明见 [TrChat 使用指南](https://docs.opentiny.design/tiny-robot/web-component/)。

## 完整应用

| 技术栈 | 项目 | 工作台 |
| --- | --- | --- |
| 原生 JS + Vite | [运行说明](examples/tr-chat-app-js/README.md) | `http://127.0.0.1:4347/workspace` |
| Angular 20 | [运行说明](examples/tr-chat-app-angular/README.md) | `http://127.0.0.1:4348/workspace` |
| React 19 | [运行说明](examples/tr-chat-app-react/README.md) | `http://127.0.0.1:4349/workspace` |

在所选项目目录安装依赖并启动开发服务。未配置模型服务时，应用使用本地流式演示数据。接入真实模型和部署方式见各项目的运行说明。

## 宿主验收工程

三个独立宿主使用相同的候选包，模拟测试回复并验证属性、事件、Slot、Renderer、浮窗和 Runtime 生命周期。

| 宿主 | 项目 | 本地地址 |
| --- | --- | --- |
| 原生 JS | [web-component-js](examples/web-component-js/README.md) | `http://127.0.0.1:4327` |
| Angular | [web-component-angular](examples/web-component-angular/README.md) | `http://127.0.0.1:4328` |
| React | [web-component-react](examples/web-component-react/README.md) | `http://127.0.0.1:4329` |

使用 Node 22（至少 22.12）和 pnpm 10.34.5。在已安装依赖的 TinyRobot SDK 检出根目录运行：

```sh
export TR_CHAT_DEMO_DIR=/path/to/demo-checkout
pnpm dev:wc-examples
pnpm test:wc
```

开发与测试命令在 SDK 检出内同步项目副本并安装当前构建的候选包。测试使用独立端口。只运行一个宿主时加 `--project=js`、`--project=angular` 或 `--project=react`。

三个项目共用 [展示框架](examples/web-component-shared/README.md)。新增能力页时，在 `examples/web-component-shared/catalog.js` 登记地址，再在各项目的 `src/demos/` 实现并从该项目的入口登记。
