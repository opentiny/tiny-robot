---
id: DEC-0008
status: Accepted
date: 2026-12-27
scope: core, components, react, angular, chat, kit, styles
supersedes: []
superseded_by: ''
related: []
---

# DEC-0008: 采用 Core 无框架 i18n 内核、分包聚合语言包与只读 ConfigProvider 契约

## Context

TinyRobot 当前缺乏统一的国际化基础设施，默认文案与硬编码字符串分散在 `@opentiny/tiny-robot-core`、`@opentiny/tiny-robot`（Vue 及 Vanilla QuickAssist）、`@opentiny/tiny-robot-react`、`@opentiny/tiny-robot-angular`、`@opentiny/tiny-robot-chat` 与 `@opentiny/tiny-robot-kit` 中。同时，仓库已确立框架无关 Core、React/Angular 零 Vue 依赖、React 并发安全快照、Angular Signals + Zoneless + APF 以及 Vanilla 单文件无框架构建等约束，国际化方案必须在不破坏存量中文默认体验与既有 `ThemeProvider` 的前提下统一覆盖多技术栈与 Vanilla 场景。

## Decision

1. **Core 子路径承载无框架内核**：首版不新建独立 npm 包，在 `@opentiny/tiny-robot-core/i18n` 提供框架无关的 i18n 内核与只读/可变接口分层（`I18nSource` / `I18nStore`）；其运行时模块依赖图不得包含 `vue`、`react`、`@angular/*`、DOM API 或 `@floating-ui/dom`。
2. **默认 `zh-CN` 兼容与“物理分包 + 聚合消费”语言包策略**：所有默认构建产物（含 Vanilla ESM/UMD/IIFE）仅内置 `zh-CN` 兜底，其他语言通过显式子路径按需导入且不触发隐式动态加载。词条按所属领域分包维护（`core`、`components`、`chat`、`vanilla`），但向 Vue 与 Chat 提供聚合语言包单入口；组件未来下沉至 `core` 时，原公开子路径通过 re-export 保持向后兼容。
3. **新增统一 `ConfigProvider` 与只读 `useLocale()` / `injectLocale()`**：在三端新增 `ConfigProvider`（Vue `TrConfigProvider` / `app.use()` 安装助手、React `ConfigProvider`、Angular `provideTinyRobotConfig()` 与 `[trConfig]` 指令），内部拆分独立 `LocaleContext`，不与既有 `TrThemeProvider` 合并或破坏其 API。公共消费钩子 `useLocale()` / `injectLocale()` 严格只读（不提供 `setLocale()`），写操作统一归属宿主响应源或宿主持有的 `I18nStore`。
4. **Core 严格不可变快照与纯数据优先（三层外部接入边界）**：严禁模块级可变全局语言单例，保障 SSR 请求隔离。Core Store 仅接受不可变词典数据（Tier 1）或保证历史快照不可变的版本化 `TranslatorSnapshot`（Tier 2）；依赖可变外部翻译引擎（如直接调用 `vue-i18n` / `react-i18next` 的 `t()`）的桥接不得直接进入 Core Store 快照，须留在宿主或框架适配层通过词典映射、显式 props 或插槽完成。
5. **组件 Store 解耦与 Vanilla 双轨隔离**：组件 Core Store（如 `ModelSelectorStore`）不直接耦合 `I18nStore`，由各框架适配层解析有效文案后传入；Vanilla 场景支持实例级 `i18n`（最高优先）与可选 Document 级 `configureVanillaLocale(config, root?)`（`WeakMap<Document>`，默认不监听、不写回 `html`，不引入 `window` 隐式全局注册表），并要求 QuickAssist 提供保持会话的原位 DOM 文案刷新通道。

## Alternatives

- **新建独立 `@opentiny/tiny-robot-i18n` 运行时包**：拒绝。`@opentiny/tiny-robot-core` 已被多框架与无框架体系共享并通过零 Vue 隔离校验，首版单拆新包会增加发包矩阵与版本对齐成本。
- **新增独立 `LocaleProvider` 或合并改写 `ThemeProvider`**：拒绝。独立 `LocaleProvider` 在后续扩展 `dir`、`size`、`appendTo` 等作用域默认配置时易导致 Provider 嵌套分裂；直接改写 `ThemeProvider` 则会混淆其 `html` 写属性与 `storage` 持久化契约并带来破坏性变更风险。
- **允许 Core Store 直接透传可变外部翻译函数（`t()`）并降级快照承诺**：拒绝。同语言原地热更新词典会篡改已发布历史快照，直接违背 DEC-0001 与 DEC-0003 的不可变快照及 React 并发渲染不变量。
- **`useLocale()` 暴露 `setLocale()` 或提供进程级可变全局单例**：拒绝。嵌套双语作用域与受控 Provider 下会产生写入归属歧义，进程级可变单例会引入 SSR 跨请求污染与微前端状态串扰。
- **Vanilla UMD 产物额外默认内置英文**：拒绝。会造成 CDN UMD 与 ESM 工程行为不一致，并在后续新增 Vanilla 组件时形成难以收回的体积与语言覆盖承诺。

## Consequences

- 正面：多技术栈、Chat、Kit 与 Vanilla 共享单一内核与一致优先级契约；严守零 Vue 隔离、SSR 请求隔离、React 并发快照与 Angular Zoneless 约束；存量 Vue 与 QuickAssist 用户实现零破坏平滑升级。
- 代价 / 约束：各端适配层需移除文案 props 的静态中文默认值并统一走有效值派生；存量使用可变外部 `vue-i18n` / `react-i18next` 的宿主需在宿主层将 TinyRobot 命名空间映射为不可变词典或显式 props；`components`、`chat` 与 `vanilla` 需补齐纯数据语言包子路径构建与产物守卫。

## References

- Cross-package Spec: `engineering/specs/i18n.md`
- Related Decisions: `DEC-0001`, `DEC-0002`, `DEC-0003`, `DEC-0004`
- Core Store Contract: `engineering/specs/core-store-and-adapters.md`
- Vanilla Precedent & Build Guard: `packages/components/src/vanilla/theme/service.ts`, `packages/components/vite.vanilla.config.ts`
