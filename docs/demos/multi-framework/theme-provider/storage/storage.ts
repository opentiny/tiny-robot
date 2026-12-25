// Playground 的沙箱无法访问 localStorage，在当前预览内保留设置。
function createStorage() {
  try {
    return { storage: window.localStorage, temporary: false }
  } catch {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value)
      },
    }
    return { storage, temporary: true }
  }
}

export const { storage, temporary } = createStorage()
