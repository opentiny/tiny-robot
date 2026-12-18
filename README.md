# TrChat Web Component 应用示例

三个独立项目演示如何用实验性的 `tr-chat` 接入聊天服务，以及如何在工作台里联动 QuickAssist。实验性接口的稳定性说明见 [TrChat 使用指南](https://docs.opentiny.design/tiny-robot/web-component/)。

| 技术栈 | 项目 | 工作台 |
| --- | --- | --- |
| 原生 JS + Vite | [运行说明](examples/tr-chat-app-js/README.md) | `http://127.0.0.1:4347/workspace` |
| Angular 20 | [运行说明](examples/tr-chat-app-angular/README.md) | `http://127.0.0.1:4348/workspace` |
| React 19 | [运行说明](examples/tr-chat-app-react/README.md) | `http://127.0.0.1:4349/workspace` |

在所选项目目录安装依赖并启动开发服务。未配置模型服务时，应用使用本地流式演示数据。接入真实模型和部署方式见各项目的运行说明。
