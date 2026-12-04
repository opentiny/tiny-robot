# TinyRobot Multi-Framework Component Migration Template

Use `ModelSelector` as the canonical reference when migrating or building new TinyRobot components for Vue 3, React 18+, and Angular 17–20.

## Step-by-Step Playbook

1. **Write the Spec First (`packages/core/src/<component>/SPEC.md`)**
   - Define framework-agnostic types (`types.ts`), explicit DOM/ARIA contract, keyboard & IME behavior, and dynamic renderer contexts (distinguishing static slots from contextual renderers with data + command callbacks).
2. **Extract Headless Core (`packages/core/src/<component>/`)**
   - Move pure data transforms, validation, state machine (`create<Component>Store`), and DOM controllers (Floating UI, ResizeObserver, keyboard handlers) into `@opentiny/tiny-robot-core`.
   - Enforce `Object.is` snapshot caching (`getSnapshot` / `getInternalSnapshot`) + frozen historical snapshots + explicit domain commands (no generic `setState`).
   - Write Vitest unit tests verifying snapshot stability, historical immutability, duplicate subscribe/unsubscribe, controlled/uncontrolled rejection, and IME guards.
3. **Extract Single-Source Styles (`packages/styles/src/`)**
   - Move component `--tr-<component>-*` vars and BEM rules out of Vue SFC `<style scoped>` into `packages/styles/src/`.
   - Audit selectors for Angular custom host element compatibility (`display: contents` on host, avoid fragile `>` child combinators across component boundaries, keep sibling selectors on sibling DOM nodes inside the same template).
   - Point Vue component styles to `@opentiny/tiny-robot-styles` so there is only ONE style source.
4. **Ensure Multi-Target Icons (`@opentiny/tiny-robot-svgs`)**
   - Place raw `.svg` assets in `packages/svgs/src/assets/`.
   - Run `pnpm -F @opentiny/tiny-robot-svgs build` to emit `.` (Vue), `./react` (React), and `./raw` (zero-framework / Angular) simultaneously.
5. **Refactor Vue Baseline First (`packages/components/src/<component>/`)**
   - Keep 100% public API, slot names, emitted events, type exports, and helper exports backward compatible.
   - Run existing Playwright CT specs to verify zero behavioral regression.
6. **Build Thin Native Views for React & Angular**
   - **React (`packages/react`)**: Bridge `store.getInternalSnapshot` via `useSyncExternalStore`, compute `store.deriveSnapshot(latestConfig)` synchronously during render, sync config in `useLayoutEffect({ silent: true })`, expose typed render props (`renderItem`, `renderFooter`, ...), and verify under `<React.StrictMode>`.
   - **Angular (`packages/angular`)**: Build Standalone Components (`ChangeDetectionStrategy.OnPush`) + Signals + per-instance store (never root singleton state!) + typed `ng-template` directives with `ngTemplateContextGuard`, compile with `ng-packagr` (APF), and verify with `strictTemplates: true`.
7. **Verify with Unified Cross-Framework Playwright E2E + Clean Tarball Install**
   - Add the component's scenarios to the 3 independent consumer apps (`packages/demos/{vue,react,angular}-demo`).
   - Run ONE shared Playwright E2E spec against all 3 consumer apps.
   - Pack tarballs (`pnpm pack`) and verify React/Angular packages install & build with ZERO `vue` runtime dependency.
