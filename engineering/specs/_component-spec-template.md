---
component: <ComponentName>
status: Active # Draft | Active | Deprecated
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot-styles'
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-react'
  - '@opentiny/tiny-robot-angular'
decisions: [] # 关联决策 ID，如 [DEC-0001]
---

# <ComponentName> Specification

## 1. Scope & Non-goals

- **Scope**：定义组件解决的核心问题、适用场景及三端共享行为边界。
- **Non-goals**：明确不承担的职责，避免后续范围蔓延。

## 2. Data Model & Public Contract

- 核心配置项，以及各状态的所有权、初值和生效时机。适用时说明受控 / 非受控模式、应用回传和拒绝更新的行为。
- 领域命令列表（Domain Commands）；完整 TypeScript 类型定义以 `./types.ts` 为准，此处不重复抄写。

## 3. DOM & ARIA Contract

- 关键语义结构、ARIA role / attribute 及状态映射。
- 焦点管理规则与跨框架共享的语义定位契约（避免依赖框架私有类名）。

## 4. Interaction, Keyboard & IME

- 核心交互流转与状态变化。复杂分支可用「当前状态 / 动作 / 条件 / 下一状态 / 事件」表格。
- 键盘快捷键行为表与输入法组合态（`isComposing`）保护规则。

## 5. Slots & Contextual Renderers

- **Static Slots**：纯静态占位插槽清单及默认降级内容。
- **Contextual Renderers**：携带状态快照与领域命令回调的动态渲染点（对应 Vue Slot / React Render Prop / Angular `ng-template`）。
- 自定义结构需要保留的交互与无障碍行为，以及组件和应用分别负责的部分。

## 6. Invariants & Edge Cases

- 不可违背的系统不变量（如快照稳定性与历史不可变性、多实例隔离、SVG 安全渲染等）。
- 边界条件、资源所有者、卸载清理及异步操作失效规则。

## 7. Verification & References

- 关键验收场景的前提、操作、可观察结果及适用环境，以及对应测试用例或尚待补充的覆盖。
- Core Types & Store: `./types.ts`, `./store.ts`
- Core Tests: `packages/core/tests/...`
- Cross-framework E2E: `packages/test/multi-framework/...`
- Related Decisions: `engineering/decisions/...`
