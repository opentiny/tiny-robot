import { fileURLToPath } from 'node:url'

// Shared links refer to the compatible module interface, independent of the deployment base.
const modules = {
  vue: ['@opentiny/tiny-robot', '@opentiny/tiny-robot-svgs'],
  react: ['@opentiny/tiny-robot-react/anchor', '@opentiny/tiny-robot-react', '@opentiny/tiny-robot-svgs/react'],
  angular: ['@opentiny/tiny-robot-angular', '@opentiny/tiny-robot-svgs/raw'],
  styles: ['@opentiny/tiny-robot-styles'],
}

const asset = (name) => `tiny-robot-${name}-v1`

export const docsEntries = (workspace) =>
  Object.fromEntries(
    Object.keys(modules)
      .filter((name) => workspace || name !== 'vue')
      .map((name) => [asset(name), fileURLToPath(new URL(`./${name}.js`, import.meta.url))]),
  )

export const componentPeers = { react: 'react-dom', angular: '@angular/common' }

export function componentImports(framework, runtimeAsset = '') {
  const imports = Object.fromEntries(
    [framework, 'styles'].flatMap((name) => modules[name].map((id) => [id, `./vendor/${asset(name)}.js`])),
  )
  const peer = componentPeers[framework]
  if (peer) imports[peer] = './' + runtimeAsset
  return imports
}
