# @opentiny/tiny-robot-core

Framework-agnostic headless core and state machines for TinyRobot components.

Use `@opentiny/tiny-robot-core/dom` for browser primitives such as floating
positioning, focus, and IME detection.

```ts
import { resolveOverlayTarget } from '@opentiny/tiny-robot-core/dom'
```

The root entry exports only platform-independent APIs (such as headless stores,
types, and pure transforms) and loads independently of the DOM subpath without
requiring `@floating-ui/dom`.

## Bubble message groups

Use the root entry or `@opentiny/tiny-robot-core/bubble` to group messages while
keeping their original indexes. Each user message starts a separate group by default.

```ts
import { getBubbleMessageGroups, resolveBubbleMessageIndex } from '@opentiny/tiny-robot-core/bubble'

const groups = getBubbleMessageGroups([{ role: 'user' }, { role: 'assistant' }, { role: 'tool' }])
resolveBubbleMessageIndex(groups[1], 1) // 2
```

For keyed lists, pass the previous committed history to `reconcileBubbleMessageGroups`.
Keep the returned history per list after rendering. Within a group, use
`createBubbleMessageKeyResolver(group.messages)` and fall back to the local
index when the resolver returns `undefined`.
