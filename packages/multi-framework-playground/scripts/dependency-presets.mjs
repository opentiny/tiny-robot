const esm = 'https://esm.sh/'
const cdn = 'https://cdn.jsdelivr.net/npm/'
const tinyRobot = '@opentiny/tiny-robot'
const chat = '@opentiny/tiny-robot-chat'
const kit = '@opentiny/tiny-robot-kit'
const svgs = '@opentiny/tiny-robot-svgs'

export const workspaceImports = {
  [tinyRobot]: './vendor/workspace-components.js',
  [kit]: './vendor/workspace-kit.js',
  [chat]: './vendor/workspace-chat.js',
  [svgs]: './vendor/workspace-svgs.js',
  [`${tinyRobot}/vanilla`]: './vendor/workspace-vanilla.js',
  [`${tinyRobot}/dist/style.css`]: './vendor/workspace-components.css',
  [`${tinyRobot}/vanilla/style.css`]: './vendor/workspace-vanilla.css',
  [`${chat}/dist/style.css`]: './vendor/workspace-chat.css',
}

export const tinyRobotPackages = [tinyRobot, chat, kit, svgs]

/** @param {string} version */
export const tinyRobotPreset = (version) =>
  `${esm}${tinyRobot}@${version}?bundle&external=vue,@opentiny/vue,${kit},${svgs}&target=es2022`

/** @param {string} version */
export function tinyRobotImports(version) {
  const style = 'dist/style.css'
  const bundle = (name, external = 'vue') => `${esm}${name}@${version}?bundle&external=${external}&target=es2022`
  return {
    [tinyRobot]: tinyRobotPreset(version),
    [`${tinyRobot}/vanilla`]: `${cdn}${tinyRobot}@${version}/dist/vanilla/index.js`,
    [`${tinyRobot}/vanilla/style.css`]: `${cdn}${tinyRobot}@${version}/dist/vanilla/style.css`,
    [`${tinyRobot}/${style}`]: `${cdn}${tinyRobot}@${version}/${style}`,
    [kit]: bundle(kit),
    [svgs]: bundle(svgs),
    [chat]: bundle(chat, ['vue', '@opentiny/vue', tinyRobot, kit, svgs].join(',')),
    [`${chat}/${style}`]: `${cdn}${chat}@${version}/${style}`,
  }
}

export const echartsPreset = (version) => `${esm}echarts@${version}?bundle&target=es2022`

const tinyVue = 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/'
export const tinyRobotPeers = {
  '@opentiny/vue': tinyVue + 'tiny-vue-pc.mjs',
  '@opentiny/vue-common': tinyVue + 'tiny-vue-common.mjs',
  '@opentiny/vue-icon': tinyVue + 'tiny-vue-icon.mjs',
  '@opentiny/vue-locale': tinyVue + 'tiny-vue-locale.mjs',
  echarts: echartsPreset('5.6.0'),
}
