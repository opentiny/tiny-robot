---
id: DEC-0002
status: Accepted
date: 2026-12-05
scope: svgs, react, angular, core, styles
supersedes: []
superseded_by: ''
related: ['#534']
---

# DEC-0002: React/Angular 产物严格零 Vue 依赖，SVGs 通过多目标子路径与品牌描述符隔离

## Context

TinyRobot 原有的 `@opentiny/tiny-robot-svgs` 根入口默认输出 Vue 图标组件。如果 React 或 Angular 适配层直接依赖旧入口，或工作区依赖链中不小心引入 `vue`，会导致 React/Angular 消费者被迫安装或打包 Vue 运行时；此外，Angular 若直接以原始 HTML 字符串拼接注入 SVG，会带来 XSS 风险。

## Decision

1. `@opentiny/tiny-robot-core`、`@opentiny/tiny-robot-styles`、`@opentiny/tiny-robot-react` 与 `@opentiny/tiny-robot-angular` 均不得直接或传递依赖 `vue`。
2. `@opentiny/tiny-robot-svgs` 保留 `.` 与 `./vue` 入口以兼容既有 Vue 消费者，同时从同一批 `src/assets/*.svg` 源文件构建 `./react` 与框架无关的 `./raw`（均提供 ESM/CJS 及 `.d.ts`/`.d.cts`），并将 `vue`、`react` 声明为 optional `peerDependencies`。
3. Angular 端渲染图标时，必须通过 `TrSvgIconDirective` 消费带品牌标记（branded）的 `@opentiny/tiny-robot-svgs/raw` 描述符，禁止绕过安全净化直接注入不受信任的 SVG HTML。
4. 通过 `scripts/verify-multi-framework-tarballs.mjs` 在真实 `pnpm pack` tarball 级别持续校验直接依赖字段、打包产物导入、无 `vue` 隔离消费端冒烟、ESM/CJS 导出与 Vue / React / Raw 类型声明中 `Icon*` 导出名称集合的一致性；引入新外部依赖时，其完整传递依赖闭合仍需通过依赖评审与锁文件核对。

## Alternatives

- **按框架拆分多个独立图标包（如 `svgs-vue` / `svgs-react` / `svgs-angular`）**：拒绝。多包同步发布和图标资产对齐成本过高，易出现图标缺失。
- **在 Angular 模板中直接用 `innerHTML` + `bypassSecurityTrustHtml` 渲染 SVG 字符串**：拒绝。绕过 Angular 内置安全机制会扩大 XSS 攻击面，不利于企业级安全审计。

## Consequences

- 正面：React 与 Angular 消费端可实现完全干净的零 Vue 依赖安装与打包，SVG 资产保持单一源文件来源，Angular 图标渲染具备可验证的安全边界。
- 代价 / 约束：新增或修改包导出路径、组件子路径或 SVG 构建入口时，必须同步更新 `scripts/verify-multi-framework-tarballs.mjs` 并通过校验。

## References

- SVGs Package: `packages/svgs/package.json`
- Angular SVG Directive: `packages/angular/src/svg-icon/tr-svg-icon.directive.ts`
- Tarball Isolation Guard: `scripts/verify-multi-framework-tarballs.mjs`
- Implementation PR: `#534`
