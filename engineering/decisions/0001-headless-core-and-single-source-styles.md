---
id: DEC-0001
status: Accepted
date: 2026-11-18
scope: core, styles, components, react, angular
supersedes: []
superseded_by: ''
related: ['#534']
---

# DEC-0001: 采用框架无关 Headless Core 与单一 Styles 信源支撑多框架组件

## Context

TinyRobot 需要从 Vue 3 单技术栈扩展到同时支持 Vue 3、React 18+ 与 Angular 20+。如果三端各自复制状态机、交互逻辑和样式代码，很快会出现行为漂移和维护成本成倍上升；同时既有 `@opentiny/tiny-robot`（Vue 3）已存在外部用户，迁移过程中不能破坏其公开 API 与使用方式。

## Decision

1. 建立框架无关的 `@opentiny/tiny-robot-core`（`packages/core`）承载数据模型、状态机、纯转换函数与 DOM 控制器，严禁引入 `vue`、`react` 或 `@angular/*` 依赖。
2. Headless Store 必须满足快照 `Object.is` 稳定性、历史快照不可变性、仅暴露显式领域命令（无通用 `setState` 逃生口）以及受控/非受控拒绝更新语义。
3. 建立 `@opentiny/tiny-robot-styles`（`packages/styles`）作为 CSS Token 与组件 BEM 样式的唯一信源，Vue、React、Angular 三端共同消费，不得在各框架包内维护平行样式副本。
4. 现有 `@opentiny/tiny-robot`（`packages/components`）作为迁移基线，保留 100% 向后兼容的公开 props、事件、插槽、组件别名、类型与辅助函数导出。

## Alternatives

- **基于 Web Components / Shadow DOM 统一封装**：拒绝。Shadow DOM 在主题变量穿透、外部样式覆盖、SSR/Hydration、上下文插槽渲染及三端模板类型提示上的体验受限，难以兼顾 Vue/React/Angular 原生开发体验。
- **Vue / React / Angular 各自独立实现逻辑与样式**：拒绝。交互边界（如键盘导航、IME 组合态、浮层定位）与视觉样式难以长期对齐，维护成本高。

## Consequences

- 正面：对已完成迁移及新增的多框架组件，核心状态逻辑与视觉样式均只有单一事实来源，各框架适配层保持薄且易于审计（未迁移的存量 Vue 组件仍暂用 `packages/components` 内的本地样式，随组件迁移逐步切换至 `@opentiny/tiny-robot-styles`）。
- 代价 / 约束：新增或迁移组件必须先编写组件 Spec 并下沉逻辑与样式；`packages/styles` 的选择器必须兼顾 Angular 自定义宿主元素（避免脆弱的跨组件 `>` 选择器，按需使用 `display: contents`）。

## References

- Workflow: `.agents/skills/multi-framework-component-dev/SKILL.md`
- Core Contract Helper: `packages/core/tests/helpers/storeContract.ts`
- Styles Guard: `packages/styles/scripts/check-styles.mjs`
- Implementation PR: `#534`
