---
component: History
status: Active
packages: ['@opentiny/tiny-robot']
decisions: [DEC-0004]
---

# History rename interaction

This contract describes the existing Vue rename editor; it does not introduce a Core implementation or a framework migration.
Public types remain defined in `packages/components/src/history/index.type.ts`.

## Keyboard and IME

- Starting rename initializes the component-owned draft from the current item title and focuses/selects the text input.
- While composition is active, Enter and Escape preserve the draft and editor without emitting `item-title-change`. Composition is active when any of `KeyboardEvent.isComposing`, legacy `keyCode === 229`, or the state between `compositionstart` and `compositionend` indicates it.
- After composition ends, ordinary Enter emits `item-title-change(newTitle, item)` once and closes the editor. Escape closes the editor without emitting a rename.
- Composition state is reset when editing starts or is cancelled/confirmed, so an interrupted composition cannot affect the next editor session.
- Mouse confirm emits the rename request and closes the editor; mouse cancel closes it without a request. An outside click follows `renameControlOnClickOutside`: omitted or `confirm` confirms, `cancel` closes without a request, and `none` leaves the editor and draft intact. The caller owns updates to item titles.
- The outside-click policy is captured during component setup; changing this prop after mount does not replace the registered policy. Remount the component to apply a different policy.

## Verification

`packages/test/component/history/HistoryIme.spec.ts` covers both keys, each composition signal independently, ordinary keys after composition, and mouse/outside confirmation.
`packages/test/component/history/History.spec.ts` covers existing rename controls and item identity behavior.
IME coverage uses synthetic browser events; real input methods on desktop browsers require manual verification.
