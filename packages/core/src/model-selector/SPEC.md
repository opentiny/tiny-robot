# ModelSelector Cross-Framework Component Spec (Spec-First Contract)

> Status: Pilot Reference Template (`@opentiny/tiny-robot-core/model-selector`)
> Applies to: `@opentiny/tiny-robot` (Vue 3), `@opentiny/tiny-robot-react` (React 18+), `@opentiny/tiny-robot-angular` (Angular 17–20)

## 1. Responsibility Split

| Layer | Package | Ownership |
| --- | --- | --- |
| Headless Core | `@opentiny/tiny-robot-core` | Types, option normalization, duplicate detection, search & custom filter, grouping, feature field validation/resolution, immutable snapshot Store (`getSnapshot` / `getInternalSnapshot` / `subscribe`), explicit commands, keyboard & IME handlers, `@floating-ui/dom` floating controller, overlay host & Shadow DOM target resolution, `ResizeObserver` non-shrinking width observer |
| Shared Styles | `@opentiny/tiny-robot-styles` | `--tr-*` tokens, `--tr-model-selector-*` vars, BEM `.tr-model-selector*` rules (zero scoped attributes) |
| Shared Icons | `@opentiny/tiny-robot-svgs` | Single `src/assets/*.svg` source compiling to `.` (Vue), `./react` (React), `./raw` (zero-framework / Angular) |
| Thin Views | Vue / React / Angular packages | Framework-native bindings, portal/teleport mounting, focus lifecycle, typed dynamic renderers (Slots / Render Props / `TemplateRef` directives) |

## 2. State & Snapshot Contract

1. **Referential Stability**: `store.getSnapshot()` and `store.getInternalSnapshot()` MUST return the exact same object reference (`Object.is(a, b) === true`) when no state has changed.
2. **Historical Snapshot Immutability**: Returned snapshots and nested `currentValues` / `groups` / `visibleOptions` are frozen and never mutated by subsequent commands.
3. **Explicit Commands Only**: Mutate state exclusively via domain commands (`requestOpen`, `requestClose`, `setOpen`, `toggleOpen`, `selectOption`, `selectHighlightedOption`, `setFeatureValue`, `setQuery`, `clearQuery`, `setHighlightedKey`, `moveHighlight`, `highlightBoundary`). No generic `setState`.
4. **Controlled / Uncontrolled Semantics**:
   - Controlled mode is latched once at mount (`value !== undefined`, `open !== undefined`, `featureValues !== undefined`).
   - Rejected controlled updates MUST leave rendered state unchanged while still firing the change callback.
   - Async model loading MUST NOT implicitly select the first model.
   - Transitioning `disabled` to `true` while open closes the panel cleanly.

## 3. Framework API & Dynamic Renderer Mapping

| Concept | Vue 3 (`@opentiny/tiny-robot`) | React 18+ (`@opentiny/tiny-robot-react`) | Angular 17+ (`@opentiny/tiny-robot-angular`) |
| --- | --- | --- | --- |
| Tag / Symbol | `<TrModelSelector>` | `<TrModelSelector>` / `<ModelSelector>` | `<tr-model-selector>` (`TrModelSelectorComponent`) |
| Controlled Value | `v-model` / `:model-value` + `@update:model-value` | `value` + `onValueChange` | `[modelValue]` + `(modelValueChange)` |
| Controlled Open | `:open` + `@update:open` | `open` + `onOpenChange` | `[open]` + `(openChange)` |
| Change Snapshot | `@change="(current, previous) => ..."` | `onChange={(current, previous) => ...}` | `(selectionChange)="fn($event)"` (`{ current, previous }`) |
| Trigger Renderer | `#trigger="{ option, label, open, featureValues, text }"` | `renderTrigger={(ctx) => ReactNode}` | `<ng-template trModelSelectorTrigger let-option="option" let-text="text">` |
| Item Renderer | `#item="{ option, selected, highlighted }"` | `renderItem={(ctx) => ReactNode}` | `<ng-template trModelSelectorItem let-option="option" let-selected="selected" let-highlighted="highlighted">` |
| Empty Renderer | `#empty="{ query }"` | `renderEmpty={(ctx) => ReactNode}` | `<ng-template trModelSelectorEmpty let-query="query">` |
| Header Renderer | `#header="{ option, query, close }"` | `renderHeader={(ctx) => ReactNode}` | `<ng-template trModelSelectorHeader let-option="option" let-query="query" let-close="close">` |
| Footer Renderer | `#footer="{ option, query, close, values, setFeatureValue, disabled }"` | `renderFooter={(ctx) => ReactNode}` | `<ng-template trModelSelectorFooter let-values="values" let-setFeatureValue="setFeatureValue" let-close="close">` |
| Custom Icon | `string \| Vue Component` | `string \| ComponentType \| ReactNode` | `string \| RawSvgIconDescriptor \| TemplateRef` |
| Portal / Teleport | `<Teleport :to="target">` | `createPortal(node, target)` | `ViewContainerRef.createEmbeddedView` + `target.appendChild` |

## 4. Shared DOM, ARIA & Keyboard Contract

- Trigger: `button.tr-model-selector__trigger` with `aria-haspopup="listbox"`, `aria-expanded`, `aria-controls="{listboxId}"`, `aria-label`.
- Floating wrapper: `.tr-model-selector__dropdown-wrapper` (`.is-positioned` once Floating UI resolves coordinates) -> `.tr-model-selector__dropdown-surface` -> `.tr-model-selector__panel`.
- Search input (when `searchable`): `input.tr-model-selector__search-input` with `role="combobox"`, `aria-controls="{listboxId}"`, `aria-activedescendant`, `aria-autocomplete="list"`, `aria-expanded="true"`, `aria-haspopup="listbox"`.
- Listbox: `div.tr-model-selector__content` with `id="{listboxId}"`, `role="listbox"`, `tabindex="-1"`, `aria-label`.
- Groups: `div.tr-model-selector__group` (`role="group"` + `aria-labelledby` when titled; `role="presentation"` otherwise).
- Options: `div.tr-model-selector__option` (`role="option"`, `aria-selected`, `aria-disabled`, `data-model-selector-option-key`).
- Feature fields: `role="switch"` + `aria-checked` for `switch`; `role="group"` + buttons with `aria-pressed` for `select`.
- Keyboard:
  - Trigger `Enter` opens panel.
  - Search `ArrowDown/Up` moves highlight (skipped while `isComposing || keyCode === 229`), `Enter` selects, `Escape` closes and restores focus to trigger, `Home/End` preserved for text editing.
  - Listbox `ArrowDown/Up/Home/End` navigates skipping disabled options, `Enter/Space` selects, `Escape` closes and restores focus to trigger.
  - Outside pointerdown closes panel without stealing focus from the clicked target.
