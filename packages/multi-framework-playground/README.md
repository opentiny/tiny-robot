# TinyRobot 多框架 Playground

Playground 在浏览器里编辑和运行一个 Vue、React 或 Angular 项目。直接打开应用会运行 Vue 气泡示例。默认使用 `@opentiny/tiny-robot@latest` 的独立气泡入口，并保留完整组件库的导入映射。在 TinyRobot 文档的[计数器](../../docs/src/examples/multi-framework.md)、[Anchor](../../docs/src/components/anchor.md)、[ModelSelector](../../docs/src/components/model-selector.md) 和 [ThemeProvider](../../docs/src/components/theme.md) 三端示例中，选择框架，再点击示例下方的 Playground 图标，即可在新标签页编辑并运行当前示例。

## 编辑、保存和分享

点击顶部的框架名称，可在新标签页打开其他框架的默认 Playground。

- 编辑后预览实时更新。停下编辑约 750 毫秒后，能成功启动预览的版本会自动保存到地址栏。预览出错时显示当前错误，地址栏保留最近一次成功保存的项目。刷新或重新打开链接时，从 URL 读取项目。
- 预览成功后，点击「复制分享链接」会立即保存并复制当前项目链接。剪贴板不可用时，页面会显示地址供手动复制。
- 分享链接保存入口、全部源码和 `import-map.json`。在新的浏览器会话中打开同一个地址，会恢复保存的项目文件。链接上限为 32 KiB，解压后的项目数据上限为 256 KiB。旧版 Vue 分享链接也适用这两个上限。较大的旧项目可先在能打开原链接的旧版查看器中缩小，再生成分享链接。
- 点击文件标签切换源码。点击 `+` 后可以输入相对路径，例如 `lib/label.ts`。按 Enter 或点击输入区外确认，按 Esc 取消。双击辅助文件名或按 F2 可以原地重命名。点击文件名旁的「×」会打开删除确认框。入口文件和 Import Map 受保护。
- 在编辑器内按 Tab，会在光标处插入制表符，按两列对齐。选中内容后按 Tab 会缩进所选行，Shift+Tab 减少缩进。先按 Escape 再按 Tab 可移出编辑器。
- 编译或运行出错时，预览会清空。使用「问题」区定位并修复，也可以刷新页面恢复地址栏中最近一次成功保存的项目。

## 入口与依赖

Playground 从项目 URL 读取框架、入口文件和导入映射。内置项目和文档 Demo 直接以组件文件为 `entry`，编译时由 Playground 生成挂载代码。链接可附带项目标题 `title` 和初始打开的文件 `openFile`。省略 `openFile` 时，编辑器打开入口文件。

| 框架    | 入口组件                                                                                             |
| ------- | ---------------------------------------------------------------------------------------------------- |
| Vue     | 单文件组件，例如 `App.vue`。默认挂载 `default` 导出。                                                |
| React   | JSX 或 TSX 组件，例如 `App.tsx`。默认挂载 `default` 导出，也可通过 `componentExport` 指定具名导出。  |
| Angular | standalone 组件类，例如 `counter.component.ts` 中的 `Counter`。通过 `componentExport` 显式指定导出。 |

组件可以直接导入样式。组件入口项目也可以通过 `stylesheet` 指定全局 CSS 文件，值是项目内的相对路径。Vue 文档示例生成的全局样式默认为 `style.css`，出现同名文件时添加数字后缀。

右上角带「默认」标记的是 Playground 随附的框架版本，离线时也能选择。展开下拉列表会在线获取当前框架的可选版本，可在列表顶部按版本号搜索。选择版本会更新项目的 `import-map.json` 并重新启动预览，预览成功后自动将新版本保存到 URL。

使用 TinyRobot 发布包的 Vue 项目会显示「TinyRobot 版本」。默认使用 `latest`。读取到主包的发布标签后，选择器会显示对应的版本号，例如 `latest (1.1.0)`。也可以搜索并固定到主包、Chat、Kit 和 SVGs 共同发布的版本。切换会同步更新这些包的 CDN 映射和项目 CSS 中的对应地址。预览成功后，当前选择随项目 URL 保存。

点源码栏最右侧的 JSON 图标打开 `import-map.json`。通过这个文件可以指定其他固定 CDN 版本。依赖包括框架运行时和项目使用的第三方包。例如，可以在 Vue 项目的 `imports` 中加入以下映射，再在源码中写 `import capitalize from 'lodash-es/capitalize'`。

```json
{
  "imports": {
    "vue": "./vendor/vue-3.5.41.js",
    "lodash-es/capitalize": "https://cdn.jsdelivr.net/npm/lodash-es@4.17.21/capitalize.js"
  }
}
```

默认情况下，Vue 示例通过 CDN 加载已发布的 TinyRobot 组件、图标和样式。Anchor、ModelSelector 和 ThemeProvider 的 React、Angular 适配包尚未发布，文档站为这两端[提供组件、图标和共享样式](../../docs/.vitepress/playground/assets.mjs)。这两端的「TinyRobot 版本」固定为「本地构建」，框架版本仍可切换。

添加第三方依赖时，使用带固定版本的 HTTPS ESM 地址，模块服务须允许跨源访问。映射支持包名、子路径和以 `/` 结尾的路径前缀。第三方模块的传递依赖也需要能通过自身 URL 或映射解析。

| 框架    | 版本选择                                                                                                                                                                                                              |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vue     | 使用站点随附的运行时，或映射到 jsDelivr、unpkg、esm.sh 上带确切 Vue 版本的运行时。单文件组件编译器会跟随运行时版本。                                                                                                  |
| React   | JSX 由 `esbuild-wasm` 转译。换版本时需一并修改 `react`、`react-dom/client`、`react/jsx-runtime` 以及项目中已有的 `react-dom`，确保 DOM 渲染器和 JSX 运行时使用同一份 React。                                          |
| Angular | Angular JIT 编译器由入口导入。版本选择器会同步更新核心映射，以及项目已配置的 `@angular/forms`、`@angular/router` 和 `@angular/animations`。使用这些额外包的项目切回默认版本时，整组 Angular 模块从 CDN 加载同一版本。 |

预览从项目导入的 HTTPS JavaScript 模块出发，沿静态导入和字符串形式的动态导入查找源码映射。开发者工具可以读取模块声明的 `.map` 文件，地址须位于 import map 已允许的模块来源。预览启动后在后台查找，单次查找最多运行 12 秒、读取 1024 个模块。新发现的地址保存在当前页面内，修改源码或切换版本触发预览重建时，新的 iframe 会按其依赖加入已找到的映射。当前 iframe 的调试权限和运行状态保持到下次重建。

遇到可识别的版本混配时，「问题」区会指出冲突的依赖并跳转到映射文件。计数器已用 Vue 3.5.32 / 3.5.41、React 18.3.1 / 19.1.0 和 Angular 20.3.35 / 21.0.0 验证。

项目 CSS 可以用 `@import` 加载 HTTPS 样式表。默认气泡示例用它加载组件库和 TinyVue 主题。外部 JavaScript 和 CSS 共用一套缓存，按资源 URL 和 HTTP 响应声明的有效期复用，最长 24 小时。首次加载或缓存失效时，预览按原地址加载，宿主页在预览启动后把符合条件的响应写入缓存。

刷新时，缓存可复用 JavaScript 的相对导入和字符串形式的动态导入，也可复用同一组允许来源下的嵌套样式，保留 CSS 图层和条件导入。响应禁止存储、跨域读取受限或资源需要浏览器按原地址解析时，预览直接从原地址加载。

Vue 的 `.jsx` 和 `.tsx` 文件使用 Vue JSX 转换，支持 `v-model` 等 Vue JSX 写法。Vue 的单文件组件支持组件内声明的 props 类型。需要在 `defineProps<Props>()` 中使用类型时，可将 `Props` 声明放在同一组件的 `<script setup lang="ts">` 中。 [Vue 编译入口](./src/vue-compiler.ts)

## 本地运行

在仓库根目录安装依赖后，启动文档，再从示例的 Playground 图标进入。Vue、React 和 Angular 的新链接均使用 `/demo-playground/`。文档原有的 `/playground/` 入口会带着链接中的快照跳到新版。新版能读取原 Vue REPL 的分享快照，预览启动成功后会生成当前项目链接。

```sh
pnpm dev:docs
```

也可从仓库根目录运行 `pnpm dev:playground`。开发服务默认位于 `http://127.0.0.1:4320/`。独立部署时运行 `pnpm build:playground`，发布本包的整个 `dist/`。站点可以部署在根路径或子目录。旧项目链接若指向部署产物已更换的随附框架文件，可在预览报错后用框架版本选择器重新选择当前默认版本。预览成功后，地址栏会保存更新后的映射。

### 使用工作区源码

[PR 文档构建](../../.github/workflows/pr-ci-docs.yml)为 Surge 预览站启用工作区模式。从预览站的示例打开 Playground，即可验证该次 CI 构建的 TinyRobot 代码。正式文档默认使用 CDN 上的 Vue 发布包，省略工作区的 Vue 组件库、Chat、Kit、SVGs 和 Vanilla 产物。

在本机使用工作区源码时，在仓库根目录按需运行以下任一命令。

```sh
# 启动文档或独立 Playground
PLAYGROUND_USE_WORKSPACE=true pnpm dev
PLAYGROUND_USE_WORKSPACE=true pnpm dev:playground

# 构建文档或独立 Playground
PLAYGROUND_USE_WORKSPACE=true pnpm build:docs
PLAYGROUND_USE_WORKSPACE=true pnpm build:playground
```

开发服务监听组件、适配层、Core、样式和图标等包的源码。保存后，终端显示 `[playground] updated` 表示构建成功。引用工作区模块的 Playground 页面会定期检查这些模块，有更新时重新运行预览并保留当前草稿。构建失败时，修复源码并保存即可重试整批改动。静态构建只包含构建时的代码。

开发时，引用工作区模块的项目会在本地脚本或样式下载失败时自动重试。连续失败时重试间隔逐步延长，检测到新构建后立即尝试加载。只引用框架运行时的项目（如 React Counter）不参与工作区轮询，下载失败后可在服务恢复时重新编辑或刷新页面。

工作区模式下，新建 Vue 项目和从文档打开的 Vue 示例默认选择「本地构建」。在「TinyRobot 版本」中选择 `latest` 或指定发布版本即可对照 CDN 上的组件和样式，选回「本地构建」即可继续调试工作区源码。

开关决定新建项目和文档按钮生成的依赖映射。已有链接保留原来的 `import-map.json`。切换模式后，重新从文档打开示例，或打开不带项目片段的 Playground。工作区项目通过 `./vendor/` 引用当前部署提供的文件，分享链接保存源码和映射，组件实现随部署更新。接收方需要能访问提供相同模块路径和框架运行时的站点。TinyVue 主题等第三方依赖仍可能访问 CDN。

## 生成项目链接

在工作区内的 Node.js 构建脚本中，调用 `createPlaygroundUrl` 可直接得到可打开的链接。传入 Playground 部署地址、框架、入口和文件。对于 Vue 项目，可用 `tinyRobotVersion` 加入 TinyRobot 组件库及其依赖。可通过 `importMap.imports` 添加或覆盖映射。

```js
import { createPlaygroundUrl } from '@opentiny/tiny-robot-multi-framework-playground/project-url'

const url = await createPlaygroundUrl('https://example.com/playground/', {
  framework: 'vue',
  entry: 'App.vue',
  files: { 'App.vue': '<template><p>你好</p></template>' },
})
```

如果项目提供自己的 JavaScript 或 TypeScript 启动脚本，将脚本路径设为 `entry`，并传入 `componentExport: false`。启动脚本可以通过 `import "./style.css"` 加载项目 CSS。

调用方已有完整的 `import-map.json` 时，也可直接使用 [项目链接编码器](./src/project-link.mjs)。TinyRobot 文档在构建时从 [Demo 源码](../../docs/.vitepress/plugins/demo-playground.mjs) 生成项目链接。

## 架构

文档构建时将 Demo 源码和默认依赖映射编码进链接。浏览器解码后建立内存草稿，文件编辑、依赖映射变更和版本选择都更新这份草稿。 [项目链接协议](./src/project-link.mjs) · [运行资源清单](./scripts/runtime-assets.mjs)

编译器读取草稿，将项目文件打包为 JS 和 CSS。预览在仅启用 `allow-scripts` 的 iframe 中运行，可以和文档部署在同一个静态站点。外部 JS 和 CSS 共用一个 Cache Storage。源站允许任意来源匿名读取，且浏览器能核验缓存期限和响应变体时，宿主页按资源 URL 复用响应。首次加载及缓存条件不足时，iframe 使用资源的原始 URL。宿主页在后台填充缓存和发现源码映射，预览启动无需等待。Vue 单文件组件由独立适配器选择对应版本的 SFC 编译器。iframe 回报启动结果后，预览协调模块才允许当前修订写入 URL。自动保存和分享共用这项检查。 [编译入口](./src/compile.ts) · [Vue 编译适配](./src/vue-compiler.ts) · [外部资源缓存](./src/preview-resource-cache.ts) · [预览与保存](./src/useProjectPreview.ts)

## 验收

使用 Node.js 22.18 或更新的 22.x 版本，在包目录运行：

```sh
node --test test/*.test.mjs
pnpm exec playwright install chromium
pnpm test
PLAYGROUND_TEST_MODE=production pnpm test

# 在完整工作区中验证开发模式下的源码更新和中断恢复
PLAYGROUND_USE_WORKSPACE=true pnpm test workspace-updates.spec.ts
```

Playwright 使用独立 fixture 验证三端预览、编辑、导入映射、文件操作、保存和分享，fixture 使用框架本身与本地文件。

可以单独验证默认气泡示例使用真实 CDN 加载 TinyRobot `latest`、缓存资源，并在断开 CDN 后刷新、编辑和分享项目。在可访问 CDN 的环境中，从包目录执行以下命令。

```sh
PLAYGROUND_LIVE_CDN=1 PLAYGROUND_TEST_MODE=production pnpm test tinyrobot-live.spec.ts
```

### 文档集成测试

在完整工作区的仓库根目录运行以下命令。构建、静态检查和浏览器测试需使用相同的 `PLAYGROUND_USE_WORKSPACE` 设置。

```sh
export PLAYGROUND_USE_WORKSPACE=true
pnpm build:docs
node docs/.vitepress/scripts/verify-playground-projects.mjs
pnpm -F @opentiny/tiny-robot-multi-framework-playground exec playwright test --config playwright-docs.config.ts --workers=2 --fully-parallel --reporter=list
```

静态检查遍历[已接入的多框架示例](../../docs/.vitepress/plugins/demo-playground.mjs)，核对三端项目快照、入口导出、源码文件、导入映射和本地构建资源。新增示例加入该清单后会自动参与检查。

浏览器默认验证 Counter、Anchor、ModelSelector 和 ThemeProvider 的三端基础示例、主题存储与恢复、框架联动、编辑分享和旧链接恢复。消息示例使用 useMessage Basic 和 Chat 快速开始验证多文件加载与沙箱回复，同时检查使用 LocalStorage 或 IndexedDB 的会话示例隐藏 Playground 入口。

在最后一条命令前加上 `PLAYGROUND_FULL_EXAMPLES=1`，可额外运行标有 `@full-example` 的用例，包括 Anchor 搜索、ThemeProvider 亮暗模式与嵌套、ModelSelector 各变体、其余 useMessage 和 Chat 示例以及 AIClient 兼容示例。已有文档服务时，可为浏览器测试指定 `PLAYGROUND_DOCS_URL=http://127.0.0.1:5173/`。

默认 CDN 构建使用 `PLAYGROUND_USE_WORKSPACE=false`，Vue 组件测试通过本地模块模拟 CDN 响应。可设置 `PLAYGROUND_LIVE_CDN=1` 验证线上依赖。在可访问 npm CDN 的环境中，设置 `QUICK_ASSIST_PLAYGROUND_CDN=1` 还可验证 Monaco 选区解释。

Angular 标识来自 [Angular](https://angular.dev/press-kit)，以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。
