---
id: DEC-0004
status: Accepted
date: 2026-12-07
scope: core, styles, components, react, angular, test
supersedes: []
superseded_by: ''
related: ['#538']
---

# DEC-0004: 建立 L1–L5 跨框架测试分层，强制黑盒契约与公开包入口验证

## Context

既有测试高度绑定 Vue 组件测试（CT），部分测试直接通过相对路径导入源码内部文件或依赖 `.tr-*` 私有样式类名，且存在零覆盖或浅覆盖组件。如果不重构测试体系，多框架迁移很容易在剥离旧依赖时产生静默回归，也无法证明 Vue、React、Angular 三端行为一致。

## Decision

1. 建立 **L1–L5 分层测试体系**：
   - **L1（Core 单测）**：纯逻辑与状态机在 Node 下用 Vitest 覆盖，使用 `assertCoreStoreInvariants` 验证通用不变量，覆盖率门禁 ≥ 85%；
   - **L2（单框架适配测试）**：分别覆盖 Vue 向后兼容与公开类型回归、React `StrictMode`、Angular Zoneless 与多实例隔离；
   - **L3（跨框架共享 E2E）**：在 `packages/test/multi-framework/<component>.e2e.spec.ts` 中维护**同一份黑盒 Playwright 契约**，针对三套独立消费端 demo（`packages/demos/{vue,react,angular}-demo`）运行；默认禁止框架条件分支，经维护者批准的临时已知差异须按测试规范使用 `// @allow-framework-diff(issue#...)` 标注并关联追踪 Issue；
   - **L4（样式与视觉）**：执行 Styles 契约校验（Token 亮暗对称、无全局污染、Angular 宿主兼容），并分阶段演进视觉基线；
   - **L5（产物与隔离）**：对真实 `pnpm pack` tarball 执行零 Vue 隔离、ESM/CJS、SSR 与 Angular `ngc --strictTemplates` 检查。
2. 共享跨框架测试（`packages/test/multi-framework/`）、消费端 demo（`packages/demos/`）以及所有新增或迁移的 Vue 测试必须只通过公开包入口消费组件，禁止跨包通过相对路径直连 `packages/*/src/`；其中静态护栏脚本即时拦截共享测试与消费端 demo 中受扫描的跨包 `src/` 相对导入，其余公开入口约束由评审核对，存量 Vue 测试中的历史内部直连随对应组件迁移一并清理。
3. 跨框架 E2E 定位元素优先使用 ARIA / 语义定位器与契约 `data-testid`，禁止依赖 `.tr-*` 私有类名和框架私有属性；`scripts/check-multi-framework-testing-guards.mjs` 会自动拦截字面量 `.tr-*` / 框架私有属性选择器，并逐处拦截未在其同行或紧邻上方注释块标注 `@allow-framework-diff` 的框架条件分支；属性形式类名选择器（如 `[class~="tr-*"]`）仍由评审核对。
4. 迁移零专测或浅覆盖的既有 Vue 组件前，必须先在旧实现上冻结行为基线与公开类型回归测试（`index.type.test.ts`），不得弱化既有断言。

## Alternatives

- **为 Vue / React / Angular 分别编写三套独立 E2E 用例**：拒绝。难以保证三端行为契约严格一致，且每新增一个场景都要重复维护三份用例。
- **通过路径 alias 直接测试各包 `src/` 源码**：拒绝。会掩盖 `package.json` `exports` 遗漏、产物类型路径错误、CSS 未打包及传递依赖泄漏等问题。

## Consequences

- 正面：形成可跨技术栈复用的黑盒安全网，显著降低多框架重构的回归风险，并将打包与导出错误前移到 PR 验证阶段。
- 代价 / 约束：每迁移或新增一个跨框架组件，需同步维护三套消费端 demo 场景与对应 tarball 校验入口；运行跨框架测试前需先构建各包与 demo 产物。

## References

- Testing Standard: `.agents/skills/multi-framework-component-dev/references/testing-standard.md`
- Static Guard: `scripts/check-multi-framework-testing-guards.mjs`
- Shared E2E Harness: `packages/test/multi-framework/helpers/harness.ts`
- Implementation PR: `#538`
