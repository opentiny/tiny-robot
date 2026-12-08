---
id: DEC-0003
status: Accepted
date: 2026-12-05
scope: react, angular
supersedes: []
superseded_by: ''
related: ['#534']
---

# DEC-0003: React 适配层采用并发安全桥接，Angular 适配层采用 Signals + Zoneless + APF 路线

## Context

Headless Core 是框架无关的外部状态源。在 React 18+ 并发渲染与 `<React.StrictMode>` 下，如果在渲染阶段修改外部 store 或用不当的方式同步 props，容易引发状态撕裂或副作用重复触发；在 Angular 20+ 生态下，Zoneless 与 Signals 已成为现代应用标准，沿用依赖 `zone.js` 的旧范式或全局单例状态会导致变更检测失效与多实例状态串扰。

## Decision

1. **React 18+ 适配层（`packages/react`）**：
   - 使用 `useSyncExternalStore` 订阅 `store.getInternalSnapshot`；
   - 在 `useMemo` 中通过 `store.deriveSnapshot(latestConfig)` 同步派生渲染快照，严禁在 render 阶段变更 store；
   - 在提交后通过 `useIsomorphicLayoutEffect` 调用 `syncConfig(..., { silentConfigOnly: true })` 同步最新配置；
   - 所有组件单测需在 `<React.StrictMode>` 下通过，并验证 Node `renderToString` SSR 冒烟。
2. **Angular 20+ 适配层（`packages/angular`）**：
   - 采用 Standalone 组件（Angular 20 默认，省略冗余 `standalone: true`）、`ChangeDetectionStrategy.OnPush`、Signal APIs（`input()`/`output()`/`model()`/`computed()`/`linkedSignal()`/`effect()`）及内置控制流（`@if`/`@for`/`@switch`，避免引入 `CommonModule`）；
   - 每个组件实例必须独立持有 store，禁止 root/singleton 共享组件状态；
   - 保持完全 Zoneless-ready（零 `zone.js` 依赖与脏检查假设），在 `provideZonelessChangeDetection()` 下验证；
   - 动态上下文插槽必须提供带静态 `ngTemplateContextGuard` 的 `ng-template` 指令，构建产出经 `ng-packagr` + `finalize-apf.mjs` 生成标准 APF（ESM-only），并在 `strictTemplates: true` 与 `typeCheckHostBindings: true` 下通过编译检查。

## Alternatives

- **React 直接用 `useState` + `useEffect` 镜像 store 状态**：拒绝。无法保证并发渲染下的快照一致性，且首帧与受控更新容易产生闪烁或撕裂。
- **Angular 沿用 NgModule + `CommonModule` + `zone.js` 变更检测**：拒绝。无法在 Zoneless 应用中可靠运行，且增加不必要的模板依赖与包体积。

## Consequences

- 正面：为后续新增及迁移的 React 与 Angular 组件确立现代版本最佳实践约束，落地后可避免并发撕裂、Zoneless 不更新与多实例串态等隐蔽缺陷。
- 代价 / 约束：Core Store 必须同时配合提供 `getInternalSnapshot`、`deriveSnapshot` 与静默 `syncConfig` 能力；Angular 单测需在构建 APF `dist` 后执行。

## References

- React Hook: `packages/react/src/hooks/useIsomorphicLayoutEffect.ts`
- Angular APF Pipeline: `packages/angular/package.json`, `packages/angular/scripts/finalize-apf.mjs`
- Tarball & AOT Guard: `scripts/verify-multi-framework-tarballs.mjs`
- Implementation PR: `#534`
