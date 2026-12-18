import { execSync } from 'node:child_process'

// Get command line arguments
const args = process.argv.slice(2)
const skipComponents = args.includes('--nocomponents')

try {
  // Build components and multi-framework adapters unless --nocomponents flag is present
  if (!skipComponents) {
    execSync('pnpm build:docs:deps', { stdio: 'inherit' })
  } else {
    console.log('Skipping components build (--nocomponents flag detected)')
  }

  execSync('pnpm -F docs build', { stdio: 'inherit' })

  console.log('✓ Docs build completed successfully')
} catch (error) {
  console.error('Error building docs:', error.message)
  process.exit(1)
}
