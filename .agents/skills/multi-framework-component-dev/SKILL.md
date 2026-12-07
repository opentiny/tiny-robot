---
name: multi-framework-component-dev
description: >-
  Guides multi-framework component development and Vue-to-multi-stack refactoring in TinyRobot
  for Vue 3, React 18+, and Angular 20+. Use when migrating an existing Vue component to
  multi-framework architecture, adding a new component across packages/core, packages/styles,
  packages/components, packages/react, and packages/angular, or verifying cross-framework E2E
  parity and Vue-free tarball isolation.
---

# TinyRobot Multi-Framework Component Development

Follow this workflow whenever migrating an existing Vue component or building a new TinyRobot component targeting **Vue 3**, **React 18+**, and **Angular 20+**.

## Package Architecture & Boundaries

| Package | Path | Responsibility | Framework Deps |
| :-- | :-- | :-- | :-- |
| `@opentiny/tiny-robot-core` | `packages/core` | Component specs, framework-agnostic types, state machines, pure transforms, DOM controllers (`src/dom/*`) | None |
| `@opentiny/tiny-robot-styles` | `packages/styles` | Single-source CSS tokens (`src/tokens/*`) and component Less/BEM styles (`src/components/*.less`) | None |
| `@opentiny/tiny-robot-svgs` | `packages/svgs` | Multi-target SVG icons built from `src/assets/*.svg` into `.`/`./vue`, `./react`, and `./raw` | Optional peers (`vue`, `react`) |
| `@opentiny/tiny-robot` | `packages/components` | Vue 3 baseline components (100% backward-compatible public API) | `vue` |
| `@opentiny/tiny-robot-react` | `packages/react` | React 18+ thin native adapter components and shared hooks (`src/hooks/*`) | `react`, `react-dom` (ZERO `vue`) |
| `@opentiny/tiny-robot-angular` | `packages/angular` | Angular 20+ Standalone + Signals (Zoneless-ready) APF components and `TrSvgIconDirective` | `@angular/*` (ZERO `vue`/`react`/`zone.js`) |
| Demo consumer apps | `packages/demos/{vue,react,angular}-demo` | Independent consumer apps for cross-framework Playwright E2E | Per-framework |
| Cross-framework E2E | `packages/test/multi-framework` | One shared Playwright E2E spec executed against all 3 consumer apps | Playwright |

## Mandatory 7-Step Workflow

### 1. Write the Spec First (`packages/core/src/<component>/SPEC.md`)

Define before writing implementation code:
- Framework-agnostic data models and option/config types (`types.ts`)
- Explicit DOM structure and ARIA contract (roles, attributes, focus & keyboard navigation)
- Keyboard & IME (`isComposing`) behavior
- Dynamic renderer contexts, explicitly distinguishing static slots from contextual renderers that expose state snapshots and domain command callbacks

### 2. Extract Headless Core (`packages/core/src/<component>/`)

- Move pure data transforms, validation, state machine (`create<Component>Store`), and component-specific DOM helpers into `packages/core/src/<component>/`.
- Reuse shared DOM primitives in `packages/core/src/dom/` (`createFloatingController`, `resolveOverlayTarget`, `getFloatingOverlayHost`, `observeLayoutMode`, `eventTargetsElement`).
- Enforce store invariants:
  - `Object.is` snapshot stability (`getSnapshot` / `getInternalSnapshot`)
  - Frozen historical snapshots (past emitted snapshots must remain immutable)
  - Explicit domain commands only (no generic `setState` escape hatches)
  - Controlled/uncontrolled state semantics with rejected-update fidelity
- Export the module from `packages/core/src/index.ts`, register `./<component>` in `packages/core/package.json` (`exports` + `tsup` entry in `build`/`dev` scripts).
- Add Vitest unit tests in `packages/core/tests/` verifying snapshot stability, historical immutability, duplicate subscribe/unsubscribe, controlled/uncontrolled rejection, and IME guards.

### 3. Extract Single-Source Styles (`packages/styles/src/`)

- Move component `--tr-<component>-*` variables to `packages/styles/src/tokens/<component>-vars.less` and BEM rules to `packages/styles/src/components/<component>.less` (auto-discovered and compiled by `packages/styles/scripts/build.mjs` into `dist/<component>.css` and merged into `dist/index.css`).
- Register `"./<component>.css": "./dist/<component>.css"` in `packages/styles/package.json` `exports`.
- Audit selectors for Angular custom host element compatibility:
  - Apply `display: contents` on Angular host elements where needed
  - Avoid fragile `>` direct-child combinators across custom component boundaries
  - Keep sibling combinators (`+` / `~`) strictly on sibling DOM nodes inside the same template
- Point Vue component styles in `packages/components` to `@opentiny/tiny-robot-styles` so there is only **one** style source of truth.

### 4. Ensure Multi-Target Icons (`packages/svgs`)

- Place raw `.svg` assets in `packages/svgs/src/assets/`.
- Run `pnpm -F @opentiny/tiny-robot-svgs build` to generate `.` and `./vue` (ESM + `.d.ts`), plus `./react` and `./raw` (ESM + CJS with `.d.ts` and `.d.cts`) simultaneously.
- In Angular, always render raw SVG descriptors through `TrSvgIconDirective` (`@opentiny/tiny-robot-angular`) with branded `@opentiny/tiny-robot-svgs/raw` descriptors — never inject untrusted SVG HTML directly.

### 5. Refactor Vue Baseline First (`packages/components/src/<component>/`)

- Refactor the Vue 3 component to consume `@opentiny/tiny-robot-core` and `@opentiny/tiny-robot-styles`.
- Preserve **100% backward compatibility** for public props, slot names, emitted events, TypeScript type exports, and helper exports.
- Run existing Playwright CT specs in `packages/test` to verify zero behavioral regression before building React/Angular views.

### 6. Build Thin Native Views for React & Angular

- **React (`packages/react/src/<component>/`)**:
  - Bridge `store.getInternalSnapshot` with `useSyncExternalStore`.
  - Derive render snapshots synchronously via `store.deriveSnapshot(latestConfig)` inside `useMemo` (Concurrent-Mode safe; never mutate store during render).
  - Sync latest config after commit via `useIsomorphicLayoutEffect` (`packages/react/src/hooks/useIsomorphicLayoutEffect.ts`) using `{ silentConfigOnly: true }`.
  - Expose typed render props (`renderItem`, `renderFooter`, etc.) matching the spec's contextual renderers.
  - Export from `packages/react/src/index.ts` and register `./<component>` in `packages/react/package.json` (`exports` + `tsup` entry).
  - Add Vitest + `@testing-library/react` tests in `packages/react/tests/` verified under `<React.StrictMode>`.

- **Angular (`packages/angular/src/<component>/`)**:
  - Build standalone components (default in Angular 20+; omit redundant `standalone: true`) with `ChangeDetectionStrategy.OnPush`, Signal APIs (`input()`, `output()`, `model()`, `computed()`, `linkedSignal()`, `effect()`), built-in control flow (`@if` / `@for` / `@switch`, avoiding `CommonModule`), and a **per-instance** store (never root/singleton component state).
  - Keep components **Zoneless-ready** (zero `zone.js` dependency or dirty-check assumptions; verify under `provideZonelessChangeDetection()`).
  - Provide typed `ng-template` directives with static `ngTemplateContextGuard` methods for every contextual slot.
  - Export public symbols from `packages/angular/src/public-api.ts`.
  - Build with `ng-packagr` APF pipeline (`pnpm -F @opentiny/tiny-robot-angular build`, which runs `scripts/finalize-apf.mjs`) and verify under `strictTemplates: true` and `typeCheckHostBindings: true`.

### 7. Verify Cross-Framework Parity & Tarball Isolation

- Add the component's interactive scenarios to all 3 independent consumer apps (`packages/demos/{vue,react,angular}-demo`).
- Add ONE shared Playwright E2E spec in `packages/test/multi-framework/<component>.e2e.spec.ts` asserting identical DOM/ARIA, keyboard/IME, controlled/uncontrolled, theming, and custom renderer behavior across Vue 3, React 18, and Angular 20.
- Update `scripts/verify-multi-framework-tarballs.mjs` if new package exports or consumer smoke assertions should be covered, and verify that Core, React, and SVGs (`./react` / `./raw`) load and type-check in both ESM and CJS while the Angular APF tarball (ESM-only) compiles under `ngc --strictTemplates` — all with **zero `vue` runtime dependency**.

## Hard Constraints

- Never import `vue`, `react`, or `@angular/*` inside `packages/core` or `packages/styles`.
- Never let `@opentiny/tiny-robot-react` or `@opentiny/tiny-robot-angular` depend on `vue` (directly or transitively).
- Never break existing `@opentiny/tiny-robot` (Vue) public APIs, slots, events, or type exports.
- Never bypass `TrSvgIconDirective` sanitization when rendering SVG markup in Angular.
- Keep `packages/core` and `packages/styles` registered in `scripts/publish-version-utils.js` and CI artifact uploads.

## Validation Commands

Run the full verification sequence before opening or updating a PR:

```bash
# 1. Build Vue chain (core, styles, svgs, kit, components, chat) + React/Angular + 3 demo apps
pnpm build
pnpm -F @opentiny/tiny-robot-react -F @opentiny/tiny-robot-angular -F demo-vue -F demo-react -F demo-angular build

# 2. Type-check & unit tests for multi-framework packages
pnpm -F @opentiny/tiny-robot-core -F @opentiny/tiny-robot-react -F @opentiny/tiny-robot-angular type-check
pnpm -F @opentiny/tiny-robot-core -F @opentiny/tiny-robot-react -F @opentiny/tiny-robot-angular test

# 3. Release script & tarball install checks
pnpm test:release-scripts
pnpm test:package-install
node scripts/verify-multi-framework-tarballs.mjs

# 4. Unified cross-framework Playwright E2E (Vue 3 / React 18 / Angular 20)
pnpm -F tiny-robot-test test:multi-framework
```
