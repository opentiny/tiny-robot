# TinyRobot 仓库协作指南

本文件适用于整个仓库。TinyRobot 是 OpenTiny 的 AI 对话组件库和应用开发套件，使用 pnpm workspace 管理 Vue 组件、Chat 套件和多框架组件基础设施。

## 从哪里开始

| 路径                                 | 职责                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `packages/components`                | `@opentiny/tiny-robot`，Vue 3 组件库，也包含 Vanilla QuickAssist 的实现与构建入口          |
| `packages/chat`                      | Vue 聊天页面与 UI、聊天 Runtime、会话和 MCP 集成                                           |
| `packages/kit`                       | 消息、模型服务、会话和存储等对话工具，包含框架无关入口和 Vue 集成                          |
| `packages/core`、`packages/styles`   | 多框架共享的类型、状态与 DOM 工具，以及 CSS 主题变量和共享样式                             |
| `packages/react`、`packages/angular` | React 18+ 和 Angular 20+ 原生适配层，目前均为私有工作区包，通过 tarball 检查验证消费端隔离 |
| `packages/svgs`                      | SVG 源文件与 Vue、React、原始描述符等构建入口                                              |
| `packages/cli`                       | 项目搭建与 Chat 接入 CLI，模板位于 `packages/cli/templates`                                |
| `docs`、`packages/multi-framework-playground`        | 面向外部用户的 VitePress 文档、组件示例与演练场                                            |
| `engineering`                        | 内部工程知识库：关键架构与工程决策（`decisions/`）、跨包规格与统一 Spec 模板（`specs/`）   |
| `packages/demos`、`packages/test`    | Vue、React、Angular 消费端示例，以及 Playwright 组件测试和端到端测试                       |

## 本地开发

PR CI 使用 Node.js 22，正式发布工作流使用 Node.js 24。pnpm 版本由根目录 `package.json` 的 `packageManager` 指定。在仓库根目录执行：

```sh
pnpm install --no-frozen-lockfile
pnpm dev
```

- `pnpm dev` 构建文档所需的 Vue、Chat、React 和 Angular 包并启动文档。演练场通过文档的 `/demo-playground/index.html` 提供，也可用 `pnpm dev:playground` 单独启动。
- `pnpm build` 构建 Vue/Chat 依赖链。React、Angular 和三套消费端示例有各自的构建脚本。
- 工作区包的公开入口可能指向 `dist`。修改依赖包后，先重新构建，再在文档、示例或测试中验证。
- `pnpm lint` 会自动修复，`pnpm format` 会批量改写文件。检查单个改动时，可用 `pnpm exec prettier --check <文件>`。

## 修改约定

- 多框架组件开发或迁移前，读取 [多框架组件开发技能](.agents/skills/multi-framework-component-dev/SKILL.md)，按其中的顺序编写组件规格、抽取共享逻辑和样式、回归 Vue 行为，再实现 React 与 Angular 视图。
- 共享 Core 和 Styles 保持框架无关，React 与 Angular 的打包产物保持无 Vue 运行时依赖。迁移现有 Vue 组件时，保留公开 props、事件、插槽、组件别名、类型和辅助函数导出。
- 视觉回归基线与样式契约约束：
  - 修改组件样式、主题 Token 或跨框架移植组件后，必须执行 `pnpm -F @opentiny/tiny-robot-styles test` 与相关视觉测试（本地使用 `pnpm test:visual:docker` 在固定 Linux AMD64 容器中复现）。
  - 视觉比对出现差异时默认优先修复组件实现、共享样式或 Fixture 稳定性；未经维护者批准，禁止更新、删除或覆盖 `packages/test/visual/baselines/` 下的正式基线，也禁止私自放宽 `maxDiffPixels` / `threshold` 或扩大 `mask` 绕过检查。
  - 有意变更 UI 视觉时，说明变更原因与影响范围，通过受控 CI 工作流 `.github/workflows/visual-update.yml` 生成候选基线并经维护者审核后提交。
- 修改公开入口时，核对对应包的源码出口、`package.json` 中的 `exports` 和构建产物。组件文档及示例遵循[组件文档规范](docs/component-documentation-standard.md)和[文档目录说明](docs/README.md)。
- 提交和 PR 标题遵循[贡献指南](CONTRIBUTING_zh.md)的 Conventional Commits 约定。

## 知识与决策治理

- 内部工程知识的入口见 [engineering/README.md](engineering/README.md)，与面向外部用户的 `docs/` 严格分离。
- **决策记录**：位于 [engineering/decisions/](engineering/decisions/README.md)。满足准入条件（高迁移成本/难以逆转、关键方案权衡、反直觉约束或破坏性契约变更）时，按模板新增记录并同步更新索引；旧决策变更时标记 `Superseded` 并保留原始理由。
- **权威规格**：按[规格编写规范](engineering/specs/README.md)记录行为和验收条件。组件规格就近维护在 `packages/core/src/<component>/SPEC.md`（见[组件 Spec 模板](engineering/specs/_component-spec-template.md)），跨包系统级规格按需放在 `engineering/specs/`。公开行为、DOM/ARIA 契约或系统不变量变化时必须同步更新对应 Spec 与测试。
- **执行纪律**：改动前先读取相关 Spec 和 `Accepted` 决策；合并前评估长期知识影响（见 PR 模板中的 `Knowledge Impact`）。不得静默修改已确认的 Spec 来迁就实现，也不得为了过检而凑无价值的空文档。

## 按改动范围验证

以下命令从仓库根目录运行。

| 改动                       | 验证命令                                                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vue 组件                   | `pnpm type-check`，并运行受影响的 Playwright 组件测试和端到端测试                                                                                |
| Vanilla QuickAssist 或主题 | `pnpm -F @opentiny/tiny-robot test:vanilla-theme`，构建后执行 `pnpm test:quick-assist-package`，并运行受影响的端到端测试                         |
| Kit                        | `pnpm -F @opentiny/tiny-robot-kit test`、`pnpm -F @opentiny/tiny-robot-kit test:types`                                                           |
| Chat                       | `pnpm -F @opentiny/tiny-robot-chat test`、`pnpm -F @opentiny/tiny-robot-chat type-check`                                                         |
| Core、React 或 Angular     | 对受影响的包运行 `type-check` 和 `test`，并按开发技能验证三端行为                                                                                |
| Styles 或视觉基线          | `pnpm -F @opentiny/tiny-robot-styles build && pnpm -F @opentiny/tiny-robot-styles test`、`pnpm test:multi-framework:tarballs`、`pnpm test:visual:docker` |
| CLI                        | `pnpm -F @opentiny/tiny-robot-cli test`                                                                                                          |
| 发布脚本或包入口           | `pnpm test:release-scripts`、`pnpm test:package-install`。多框架包构建后运行 `node scripts/verify-multi-framework-tarballs.mjs`                  |
| 文档                       | `pnpm build:docs`                                                                                                                          |

React 单测会加载 SVG 构建产物，Angular 单测还会直接加载自身的 `dist`。运行对应单测前，用 `pnpm -r --filter '@opentiny/tiny-robot-react...' build` 或 `pnpm -r --filter '@opentiny/tiny-robot-angular...' build` 更新包及其工作区依赖的构建产物。

Playwright 配置位于 `packages/test`。优先通过 `PLAYWRIGHT_BROWSERS_PATH` 复用与当前 Playwright 版本匹配的 Chromium 缓存。没有匹配缓存时，先在 `packages/test` 运行 `pnpm exec playwright install chromium`。系统依赖的安装方式见[测试说明](packages/test/README.md)。

从 `packages/test` 运行以下命令，可在末尾追加测试路径或 `--grep`。

```sh
pnpm exec playwright test
pnpm exec playwright test -c playwright-ct.config.ts
pnpm exec playwright test -c playwright-multi-framework.config.ts
```

最后一条命令执行 `packages/test/multi-framework` 下的共享用例，运行前按开发技能构建 Vue、React、Angular 的依赖和示例。本地涉及多框架行为改动时，也应按上述步骤构建后单独运行共享用例验证。

PR 工作流 [CI: E2E Test](.github/workflows/pr-ci-e2e-test.yml) 将组件测试分为两个分片，与常规及跨框架 E2E 测试并行。分片和 E2E job 分别上传 Playwright 报告，`e2e-test` 汇总全部测试结果。

[PR CI](.github/workflows/pr-ci.yml) 生成组件和 Demo 产物后，并行启动 Playwright、视觉回归、`verify` 和 `docs`。包预览在 `verify` 校验和 `docs` 文档构建通过后发布。需要在 runner 上安装工作区依赖的 Job 通过 [共享 Action](.github/actions/setup-workspace/action.yml) 配置 Node.js、pnpm 和依赖缓存。
