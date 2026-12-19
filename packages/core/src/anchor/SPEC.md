---
component: Anchor
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot-styles'
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-react'
  - '@opentiny/tiny-robot-angular'
decisions: [DEC-0001, DEC-0003, DEC-0004]
---

# Anchor Specification

## 1. Scope & Non-goals

Anchor provides a compact, expandable directory for sections or messages in an existing scrollport. The application lays out the positioned frame and marks content with `data-anchor-id`. Navigation leaves URL fragments and content focus under application control.

## 2. Data Model & Public Contract

- Items are ordered for display and identified by unique IDs. A scroll container scopes target lookup and scrolling. When absent, use the page. Switching scroll containers releases both pending navigation and the previous selection lock before resolving the new viewport. Scroll spy observes nested scrollports that move targets within the bound root. It uses content DOM order, the configured offset (120 px by default), and the last target at the bottom of scrollable content.
- Active ID and search query are controlled when supplied. Undefined values allow local updates, including the automatic choice of the current target. Selection requests an active ID change only if a target exists, scrolls to that target respecting its scroll margin and reduced motion, applies optional temporary feedback and emits the original item. Scroll spy honors a selected target during smooth scrolling until the user resumes scrolling or the target leaves the active region. Reduced motion requests an instant scroll even when the page enables smooth scrolling. A pending scroll ends on arrival, scrollend or a two-second fallback. A newer synchronous selection supersedes the previous selection event. Changes to unrelated directory entries do not cancel navigation. After an active-ID callback, only the current request may scroll and apply feedback to its original target. If the pending target is removed or replaced, the next scroll synchronization releases the lock and resolves the current viewport, even when the new node has the same ID.
- Hover expansion owns local state and reports expansion requests. Manual expansion reads the host's `expanded` value, defaulting to collapsed. A controlled host can reject a requested state change. Only a completed automatic collapse can request clearing the query. Empty directories and manual mode reset local hover expansion. Returning from controlled to uncontrolled search starts with an empty query. Search filters with a case-insensitive trimmed query, using the label or optional search text by default.
- The store exposes explicit commands for setting expansion and query, updating the scroll-derived active ID, and navigating the filtered directory. Rendering can derive a snapshot with the latest inputs before those inputs are committed to the store. Local state is published before its corresponding callback. An expansion callback is delivered before a resulting clear-query request. If a callback dispatches a command, it reads the committed snapshot and that command's updates follow the same ordering.
- Vue continues to expose `Anchor` / `TrAnchor` and its original update events and named slots. React exposes `Anchor` with `onActiveIdChange`, `onSearchQueryChange`, `onExpandedChange` and `onSelect`. Angular exposes `TrAnchorComponent` (`tr-anchor`) with `activeIdChange`, `searchQueryChange`, `expandedChange` and `selected`.

## 3. DOM & ARIA Contract

- Empty input items render no directory. Otherwise a navigation landmark named “Content navigation” contains a list of native buttons with each item's label as its accessible name. The current item has `aria-current="location"`. One visible result is tabbable, with the other buttons using `tabindex="-1"`. No result text is announced politely.
- Expanded directories can show a labeled search input. Truncated default labels can show a tooltip outside the directory scrollport, including when the search panel itself scrolls. The tooltip wraps within the available side space or moves above or below the row on narrow screens. If the search cap and one row cannot fit, the whole overlay scrolls. A custom item renderer retains the button and its accessible name.
- Reveal a focused or current row within the local directory scrollport. Selection leaves focus on the directory when activated from a row.

## 4. Interaction, Keyboard & IME

- Hover expands after the configured delay (300 ms by default), focus opens immediately, and leaving the directory closes it in hover mode. An editable control retains an open panel while focused. Preserve the hovered or focused row when sizing the directory and bound the directory to the visible frame. Manual mode leaves expansion to the host.
- Unmodified Arrow Up/Down and Home/End move row focus without wrapping. Enter and Space activate the focused row. Escape cancels pending hover expansion and collapses automatic expansion. Editable controls retain native editing keys. Composing keys, including the legacy key code 229, bypass directory navigation.

## 5. Slots & Contextual Renderers

- The empty slot provides static content, with `emptyText` as fallback.
- Item receives item, match segments, active, expanded and highlighted state. Marker receives item and active state. Search receives query, options and a command to set the query. Vue named slots, React render props and Angular typed templates expose these contexts. The host supplies accessible controls when replacing the search input and keeps item content suitable for a native button.

## 6. Invariants & Edge Cases

- Store snapshots retain reference identity for equivalent inputs and do not mutate historical state. Item and metadata objects belong to the application, with original identity retained for callbacks and renderers.
- The Core root and Anchor subpath are usable without DOM declarations. Browser-specific AnchorProps live in the DOM entry and are exposed through the framework adapters. The browser controller owns geometry, scroll listeners, resizing, hover, and feedback. The adapters connect it after the directory DOM is committed. Instances own their scroll and hover state. Unmount or removal of the directory detaches listeners and observers, cancels timers and animation frames, and clears temporary feedback. Feedback cleanup preserves classes already present on a target. Missing targets do not scroll the page.

## 7. Verification & References

- Vue CT covers positioning, hover, scrolling, keyboard focus and tooltip behavior before and after migration. The shared browser spec exercises selection, nested touch scrolling, search, keyboard, narrow dark tooltips, theme and teardown across independent consumers.
- Core state is verified in `packages/core/tests/anchor.test.ts`. React Strict Mode and Node SSR, Angular Zoneless/APF and isolated tarball consumption exercise framework and package boundaries.
