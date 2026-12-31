// Publish the promise before cleanup can notify synchronous observers.
export function createDisposal(cleanup: () => Promise<void>): () => Promise<void> {
  let closing: Promise<void> | undefined
  return () => {
    if (closing) return closing
    let settle!: (result: Promise<void>) => void
    closing = new Promise((resolve) => {
      settle = resolve
    })
    settle(cleanup())
    return closing
  }
}
