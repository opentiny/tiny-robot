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

For detailed layered testing rules, templates, anti-patterns, and PR verification checklists, follow `references/testing-standard.md` in this skill directory (`.agents/skills/multi-framework-component-dev/references/testing-standard.md`).

## Package Architecture & Boundaries

| Package                        | Path                                      | Responsibility                                                                                            | Framework Deps                              |
| :----------------------------- | :---------------------------------------- | :-------------------------------------------------------------------------------------------------------- | :------------------------------------------ |
| `@opentiny/tiny-robot-core`    | `packages/core`                           | Component specs, framework-agnostic types, state machines, pure transforms, DOM controllers (`src/dom/*`) | None                                        |
| `@opentiny/tiny-robot-styles`  | `packages/styles`                         | Single-source CSS tokens (`src/tokens/*`) and component Less/BEM styles (`src/components/*.less`)         | None                                        |
| `@opentiny/tiny-robot-svgs`    | `packages/svgs`                           | Multi-target SVG icons built from `src/assets/*.svg` into `.`/`./vue`, `./react`, and `./raw`             | Optional peers (`vue`, `react`)             |
| `@opentiny/tiny-robot`         | `packages/components`                     | Vue 3 baseline components (100% backward-compatible public API)                                           | `vue`                                       |
| `@opentiny/tiny-robot-react`   | `packages/react`                          | React 18+ thin native adapter components and shared hooks (`src/hooks/*`)                                 | `react`, `react-dom` (ZERO `vue`)           |
| `@opentiny/tiny-robot-angular` | `packages/angular`                        | Angular 20+ Standalone + Signals (Zoneless-ready) APF components and `TrSvgIconDirective`                 | `@angular/*` (ZERO `vue`/`react`/`zone.js`) |
| Demo consumer apps             | `packages/demos/{vue,react,angular}-demo` | Independent consumer apps for cross-framework Playwright E2E                                              | Per-framework                               |
| Cross-framework E2E            | `packages/test/multi-framework`           | One shared Playwright E2E spec executed against all 3 consumer apps                                       | Playwright                                  |

## Mandatory 7-Step Workflow

### 1. Write the Spec First (`packages/core/src/<component>/SPEC.md`)

Follow `engineering/specs/README.md` and scaffold from `engineering/specs/_component-spec-template.md` before writing implementation code. If the change introduces a hard-to-reverse architectural trade-off or non-obvious constraint, also record a decision in `engineering/decisions/` following `engineering/decisions/README.md`.

Define before writing implementation code:

- Framework-agnostic data models and option/config types (`types.ts`)
- Explicit DOM structure and ARIA contract (roles, attributes, focus & keyboard navigation)
- Keyboard & IME (`isComposing`) behavior
- Dynamic renderer contexts, explicitly distinguishing static slots from contextual renderers that expose state snapshots and domain command callbacks

For existing Vue components, complete the pre-refactor baseline in [Testing Standard §5](references/testing-standard.md) before extracting Core or Styles.

### 2. Extract Headless Core (`packages/core/src/<component>/`)

- Move pure data transforms, validation, and the state machine (`create<Component>Store`) into `packages/core/src/<component>/`. Component-specific DOM helpers may live in separate files next to the Store.
- In framework adapters, import shared DOM primitives such as `createFloatingController`, `getDeepActiveElement`, `isComposingKeyboardEvent`, `observeFocusInside`, and `createCloseFocusIntent` from `@opentiny/tiny-robot-core/dom`.
- Enforce store invariants & performance redlines:
  - `Object.is` snapshot stability (`getSnapshot` / `getInternalSnapshot`)
  - Frozen historical snapshots (past emitted snapshots must remain immutable)
  - Layered memoization & structural sharing: use `packages/core/src/utils/memo.ts` (`createMemoSelector` / `createEpochMemoSelector` / `shallowEqualRecord`) so high-frequency local interactions (hover, keyboard highlight, draft edits) never re-run monolithic `O(N)` normalization/filtering/grouping or replace unaffected slice references
  - Render-phase transient convergence: external config changes (e.g. closing or disabling) must converge transient fields directly inside `deriveSnapshot(latestConfig)` rather than relying on post-commit `syncConfig(..., { silentConfigOnly: true })` to mutate internal state
  - Explicit domain commands only (no generic `setState` escape hatches)
  - Controlled/uncontrolled state semantics unified on `!== undefined` with rejected-update fidelity
- Re-export only platform-independent APIs from `packages/core/src/index.ts`. When the root re-exports a component barrel, keep DOM helpers out of that barrel and its dependency chain. Follow the [Core package entry contract](../../../engineering/specs/core-store-and-adapters.md#包入口).
- Register each public `./<component>` entry in `packages/core/package.json` `exports` (`packages/core/tsup.config.ts` auto-discovers `src/*/index.ts`, and `test:multi-framework:guards` enforces `exports` parity). Keep internal helper directories like `packages/core/src/utils/` without an `index.ts`.
- Add Vitest unit tests in `packages/core/tests/` using `assertCoreStoreInvariants` (`packages/core/tests/helpers/storeContract.ts`) verifying snapshot stability, historical immutability, duplicate subscribe/unsubscribe, controlled/uncontrolled rejection, structural sharing (`triggerLocalChange` + `readStableSlices`), `silentSyncConsistency`, and IME guards, meeting the ≥ 85% coverage gate (`pnpm -F @opentiny/tiny-robot-core test:coverage`).

### 3. Extract Single-Source Styles (`packages/styles/src/`)

- Move component `--tr-<component>-*` variables to `packages/styles/src/tokens/<component>-vars.less` (declare derived component tokens on `:root, [data-tr-theme], [data-tr-color-mode]` so global themes, Vue `ThemeProvider`, and React/Angular subtree color modes all resolve accurately) and BEM rules to `packages/styles/src/components/<component>.less` (auto-discovered and compiled by `packages/styles/scripts/build.mjs` into `dist/<component>.css` and merged into `dist/index.css`).
- Register `"./<component>.css": "./dist/<component>.css"` in `packages/styles/package.json` `exports` and run `pnpm -F @opentiny/tiny-robot-styles test` to verify token parity, scoping, and Angular host compatibility.
- Audit selectors for Angular custom host element compatibility:
  - Apply `display: contents` on Angular host elements where needed
  - Avoid fragile `>` direct-child combinators across custom component boundaries
  - Keep sibling combinators (`+` / `~`) strictly on sibling DOM nodes inside the same template
- Point Vue component styles in `packages/components` to `@opentiny/tiny-robot-styles` so there is only **one** style source of truth.

### 4. Ensure Multi-Target Icons (`packages/svgs`)

- Place raw `.svg` assets in `packages/svgs/src/assets/`.
- Run `pnpm -F @opentiny/tiny-robot-svgs build` to generate `.` and `./vue` (ESM + `.d.ts`), plus `./react` and `./raw` (ESM + CJS with `.d.ts` and `.d.cts`) simultaneously.
- In Angular, always render raw SVG descriptors through `TrSvgIconDirective` (`@opentiny/tiny-robot-angular`) with branded `@opentiny/tiny-robot-svgs/raw` descriptors — never inject untrusted SVG HTML directly.

### 5. Refactor and Verify Vue (`packages/components/src/<component>/`)

- Refactor the Vue 3 component to consume `@opentiny/tiny-robot-core` and `@opentiny/tiny-robot-styles`.
- Preserve **100% backward compatibility** for public props, slot names, emitted events, TypeScript type exports, and helper exports.
- Enforce Vue adapter redlines:
  - Never default `{ deep: true }` on large array/list props; track only consumed fields explicitly or require immutable references.
  - Determine controlled mode strictly via `!== undefined` (never `Object.prototype.hasOwnProperty(vnode.props, ...)`, which locks controlled mode when a parent forwards `undefined`).
  - For overlay components, resolve teleport targets with `useResolvedOverlayTarget` (`packages/components/src/shared/composables/useResolvedOverlayTarget.ts`), wait until `isPositioned === true` before initial `.focus()`, and coordinate timer-free close focus restoration via `createCloseFocusIntent()`.
- Rerun the Vue baseline before building React and Angular views. Follow [Testing Standard §5](references/testing-standard.md) for CT, type checks, the shared E2E Vue project, affected application E2E, and visual comparisons.

### 6. Build Thin Native Views for React & Angular

- **React (`packages/react/src/<component>/`)**:
  - Bridge `store.getInternalSnapshot` with `useSyncExternalStore`.
  - Derive render snapshots synchronously via `store.deriveSnapshot(latestConfig)` inside `useMemo` (Concurrent-Mode safe; never mutate store during render).
  - Sync latest config after commit via `useIsomorphicLayoutEffect` (`packages/react/src/hooks/useIsomorphicLayoutEffect.ts`) using `{ silentConfigOnly: true }`.
  - Expose typed render props (`renderItem`, `renderFooter`, etc.) matching the spec's contextual renderers.
  - Enforce React adapter redlines:
    - Never check dev mode with `globalThis.process`; always import `isDevEnvironment()` from `packages/react/src/utils/isDev.ts` so bundlers can statically replace `process.env.NODE_ENV !== 'production'` and process-free browsers emit zero `devWarnings`.
    - When cloning custom icons with `cloneElement`, never inject SVG-only `focusable` onto non-SVG intrinsic HTML elements (only apply to `'svg'` or composite components).
    - For overlays, pair `focusin` + `focusout` via `observeFocusInside`, wait for `isPositioned === true` before initial `.focus()`, and use lazily initialized `createCloseFocusIntent()` without `setTimeout(0)`.
  - Export from `packages/react/src/index.ts` and register `./<component>` in `packages/react/package.json` `exports` (`packages/react/tsup.config.ts` auto-discovers `src/*/index.ts`).
  - Add Vitest + `@testing-library/react` tests in `packages/react/tests/` verified under `<React.StrictMode>`, plus a pure Node No-DOM SSR smoke test (`*.ssr.test.tsx` with `// @vitest-environment node`).

- **Angular (`packages/angular/src/<component>/`)**:
  - Build standalone components (default in Angular 20+; omit redundant `standalone: true`) with `ChangeDetectionStrategy.OnPush`, Signal APIs (`input()`, `output()`, `model()`, `computed()`, `linkedSignal()`, `effect()`), built-in control flow (`@if` / `@for` / `@switch`, avoiding `CommonModule`), and a **per-instance** store (never root/singleton component state).
  - Keep components **Zoneless-ready** (zero `zone.js` dependency or dirty-check assumptions; verify under `provideZonelessChangeDetection()`).
  - Provide typed `ng-template` directives with static `ngTemplateContextGuard` methods for every contextual slot.
  - Enforce Angular adapter redlines:
    - Never pass `force: true` unconditionally inside routine `effect()` `syncConfig` calls (breaks `Object.is` snapshot stability).
    - Always wrap `TemplateRef` icons inside a styled element carrying the icon class and `aria-hidden="true"`.
    - For overlays, pair `focusin` + `focusout` via `observeFocusInside`, wait for `isPositioned === true` before initial `.focus()`, and use `createCloseFocusIntent()` consuming intent only on confirmed `open -> closed` transitions.
  - Export public symbols from `packages/angular/src/public-api.ts`.
  - Build with `ng-packagr` APF pipeline (`pnpm -F @opentiny/tiny-robot-angular build`, which runs `scripts/finalize-apf.mjs`) and verify under `strictTemplates: true` and `typeCheckHostBindings: true`.
  - Add Zoneless tests in `packages/angular/tests/` against the built APF bundle verifying `provideZonelessChangeDetection()`, per-instance state isolation (two instances side-by-side), and SVG sanitization where applicable.

### 7. Verify Cross-Framework Parity & Tarball Isolation

- Follow the L1–L5 test pyramid and PR checklist in `references/testing-standard.md`.
- Reuse shared Vue PNGs across all three frameworks. For new visual states or intentional changes, follow [Testing Standard §4.4](references/testing-standard.md#新增和更新视觉基线) to generate candidates in the contributor's fork by default. Obtain maintainer visual approval before applying PNGs, then verify pixel comparisons in Docker.
- Add the component's interactive scenarios to all 3 independent consumer apps (`packages/demos/{vue,react,angular}-demo/src/scenarios/`) and register them in each demo's scenario registry (`scenarios/index.ts`) using the shared harness contract (`?component=<name>&theme=light|dark`, `data-framework`, `data-scenario`, `data-tr-color-mode`, and `data-testid` hooks) while consuming built workspace packages only.
- Maintain one shared Playwright E2E spec in `packages/test/multi-framework/<component>.e2e.spec.ts` importing `{ expect, test }` and helpers from `./helpers/harness` (`openScenario`, `toggleTheme`, `pressKeyDuringImeComposition`, `expectUnmountedCleanly`, plus automatic `pageErrorGuard` teardown checks) with no framework-conditional branches by default (any maintainer-approved temporary exception must follow `references/testing-standard.md` and be annotated with `// @allow-framework-diff(issue#...)`) and semantic locators (`getByRole` / `aria-*` / contract `data-testid`, avoiding private `.tr-*` classes) asserting identical DOM/ARIA, keyboard/IME, controlled/uncontrolled rejection, theming, custom renderer, and unmount cleanup behavior across Vue 3, React 18, and Angular 20.
- Update `scripts/verify-multi-framework-tarballs.mjs` whenever adding package exports or component subpaths, and verify that Core, React, and SVGs (`./react` / `./raw`) load and type-check in both ESM and CJS, pass No-DOM SSR & React `renderToString` smoke, maintain Vue/React/Raw SVG icon parity, and that the Angular APF tarball (ESM-only) compiles under `ngc --strictTemplates` — all with **zero `vue` runtime dependency**.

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
pnpm build:multi-framework

# 2. Type-check (including Angular ngc --strictTemplates) & full multi-framework verification
pnpm -F @opentiny/tiny-robot-core -F @opentiny/tiny-robot-react -F @opentiny/tiny-robot-angular type-check
pnpm test:multi-framework

# 3. Release script & traditional tarball install checks
pnpm test:release-scripts
pnpm test:package-install

# 4. Verify shared visual baselines in Linux AMD64 (read-only)
pnpm test:visual:docker
```
