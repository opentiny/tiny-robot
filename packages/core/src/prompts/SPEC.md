---
component: Prompt / Prompts
status: Active
packages: ['@opentiny/tiny-robot']
decisions: [DEC-0004]
---

# Prompt keyboard interaction

This contract describes the existing Vue components; it does not introduce a Core implementation or a framework migration.
Public props and list event types remain defined in `packages/components/src/prompts/index.type.ts`.

## DOM and activation

- Prompt retains its div-based layout and styles, with `role="button"`. Enabled items have `tabindex="0"`; disabled items have `tabindex="-1"` and `aria-disabled="true"`.
- Keyboard focus uses an inset outline so the non-wrapping list's overflow container does not clip the focus indicator. Unfocused item appearance is unchanged.
- A focused enabled Prompt activates once on Enter or Space keydown. Space prevents the browser scrolling default; repeated keydown events do not activate again, and keyup does not cause a second activation.
- Keyboard activation follows the native click path. Standalone `click` receives the original mouse event; Prompts emits `item-click(event, item)` with that same event and the original raw item object, exactly as with mouse activation.
- Disabled items neither emit click/item-click nor enter sequential keyboard navigation. Synthetic clicks are guarded as well as pointer clicks.
- Keyboard events originating from descendant controls are left to those controls. Their normal click bubbling behavior remains unchanged.
- The Prompts footer is outside the item activation boundary: its controls remain independently focusable and operable, without emitting `item-click`.

## Verification

`packages/test/component/prompts/PromptKeyboard.spec.ts` covers Tab reachability and Enter/Space for both components, repeated keydown suppression, click event/object identity, disabled isolation, descendant controls, footer operation, and Space default prevention.
Existing visual baselines must remain unchanged.
