import { execSync } from 'node:child_process'

// Get command line arguments
const args = process.argv.slice(2)
const skipComponents = args.includes('--nocomponents')

try {
  // Build components unless --nocomponents flag is present
  if (!skipComponents) {
    execSync('pnpm build:components', { stdio: 'inherit' })
    execSync('pnpm -F @opentiny/tiny-robot-react -F @opentiny/tiny-robot-angular build', { stdio: 'inherit' })
  } else {
    console.log('Skipping components build (--nocomponents flag detected)')
  }

  // Build playground
  const docsBase = process.env.VITEPRESS_BASE || '/'
  execSync('pnpm build:playground', {
    stdio: 'inherit',
    env: {
      ...process.env,
      PLAYGROUND_BASE: process.env.PLAYGROUND_BASE || `${docsBase.replace(/\/$/, '')}/playground/`,
    },
  })

  // Build docs
  execSync('pnpm -F docs build', { stdio: 'inherit' })

  execSync('node scripts/copy-playground.js packages/playground/dist docs/dist/playground', { stdio: 'inherit' })

  console.log('✓ Docs build completed successfully')
} catch (error) {
  console.error('Error building docs:', error.message)
  process.exit(1)
}
