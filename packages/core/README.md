# @opentiny/tiny-robot-core

Framework-agnostic headless core and state machines for TinyRobot components.

Use `@opentiny/tiny-robot-core/dom` for browser primitives such as floating
positioning, focus, and IME detection.

```ts
import { resolveOverlayTarget } from '@opentiny/tiny-robot-core/dom'
```

The root entry is reserved for platform-independent APIs. It currently exports
no runtime APIs and loads independently of the DOM subpath.
