interface PreviewLoad {
  start: (release: () => void) => void
  visible: boolean
}

export function createPreviewLoadQueue(limit: number) {
  const waiting = new Set<PreviewLoad>()
  let active = 0
  let scheduled = false

  function schedule() {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      while (active < limit && waiting.size) {
        const job = [...waiting].find((item) => item.visible) ?? waiting.values().next().value!
        waiting.delete(job)
        active++
        let released = false
        job.start(() => {
          if (released) return
          released = true
          active--
          schedule()
        })
      }
    })
  }

  return {
    enqueue(start: PreviewLoad['start'], visible: boolean) {
      const job = { start, visible }
      waiting.add(job)
      schedule()
      return {
        setVisible(visible: boolean) {
          job.visible = visible
        },
        cancel() {
          waiting.delete(job)
        },
      }
    },
  }
}

export const demoPreviewLoadQueue = createPreviewLoadQueue(3)
