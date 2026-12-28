export function getThemeStorage(): Storage | undefined {
  try {
    return window.localStorage
  } catch {
    // Browser policies can deny access before any storage method is called.
    return undefined
  }
}
