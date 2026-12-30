declare const process: { env?: { NODE_ENV?: string } } | undefined

/**
 * Bundler-friendly development environment check shared by `@opentiny/tiny-robot-react`.
 * Preserves the literal `process.env.NODE_ENV !== 'production'` expression so Vite, Rollup,
 * and Webpack can statically replace it during production builds, while safely returning
 * `false` in pure browser runtimes where `process` is undefined.
 */
export function isDevEnvironment(): boolean {
  return (
    typeof process !== 'undefined' && process != null && process.env != null && process.env.NODE_ENV !== 'production'
  )
}
