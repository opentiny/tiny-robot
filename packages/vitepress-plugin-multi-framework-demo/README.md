# VitePress 多框架 Demo 插件

在同一份 VitePress 组件文档中切换 Vue、React 和 Angular，同步查看 iframe 预览与示例源码。

## 安装

Node.js 版本要求及完整的 peer 依赖见 [package.json](./package.json)。在文档站点的 `devDependencies` 中声明构建工具、预览运行时和示例直接导入的 npm 包。

| 使用时机 | 依赖版本 |
| --- | --- |
| VitePress 配置加载、预览构建和源码收集 | `vitepress ^1.6.4`、`vite ^6.4.6`、`typescript ~5.9.0`、`vue ^3.5.0`。`vue` 包提供 `vue/compiler-sfc`。 |
| Angular 示例编译 | 插件包解析 `@angular/compiler-cli ~20.3.0`。仓库 workspace 已在插件包中声明该开发依赖。 |
| 浏览器预览 | Vue 使用 `vue ^3.5.0`。React 使用同一版本的 `react` 和 `react-dom`，支持 `^18.3.0` 或 `^19.0.0`。Angular 使用 `@angular/common`、`@angular/compiler`、`@angular/core` 和 `@angular/platform-browser`，这些包须使用同一个 `20.3.x` 版本，并安装与 Angular 兼容的 `rxjs`。 |

例如，从文档站点目录安装 React 18 和 Angular 20.3.35 的运行时及构建工具。

```sh
pnpm add -D 'vitepress@^1.6.4' 'vite@^6.4.6' 'typescript@~5.9.0' 'vue@^3.5.0' \
  react@18.3.1 react-dom@18.3.1 \
  @angular/common@20.3.35 @angular/compiler@20.3.35 @angular/core@20.3.35 \
  @angular/platform-browser@20.3.35 'rxjs@^7.4.0'
```

若加载 `.vitepress/config.mts` 时遇到模块解析错误，先核对错误中列出的包和它所在的 workspace 包。若错误指向 `@angular/compiler-cli`，在插件包中安装与 Angular 运行时版本匹配的编译器，再重建插件。

将文档站点和插件都放在同一个 `pnpm-workspace.yaml` 的包范围内。在文档站点目录添加 workspace 依赖。

```sh
pnpm add -D '@opentiny/vitepress-plugin-multi-framework-demo@workspace:*'
```

如果站点已在 `devDependencies` 中声明 `"@opentiny/vitepress-plugin-multi-framework-demo": "workspace:*"`，直接从下面的根目录步骤开始。TinyRobot 的正式文档站已声明此依赖。

在 workspace 根目录安装各包的依赖，再构建插件，生成文档站点要导入的 `dist/`。

```sh
pnpm install --no-frozen-lockfile
pnpm --filter @opentiny/vitepress-plugin-multi-framework-demo build
```

## 在文档中添加第一个示例

下面用同一个计数按钮演示接入流程。示例源码放在站点根目录的 `examples/`，组件文档放在 `src/components/`。本节的运行命令从站点根目录执行。

### 1. 配置 VitePress

在 `.vitepress/config.mts` 中设置 `srcDir: 'src'`，并把 `examplesDir` 指向站点根目录下的 `examples/`。`new URL('../examples', import.meta.url)` 从配置文件所在的 `.vitepress/` 向上一级，再进入 `examples/`。已有站点可以保留自己的 `srcDir`，并按 Markdown 页面的实际位置调整后面的源码引用。

`examplesDir` 应指向受信任的源码。预览 iframe 与文档站点同源，示例以站点同源权限执行，可以访问同源页面和资源。

同一个插件实例提供两个入口。`vitePlugin` 负责登记、编译和打包预览，`markdownPlugin` 负责让文档使用插件组件，并处理源码引用。

```ts
import { fileURLToPath } from 'node:url'
import { multiFrameworkDemo } from '@opentiny/vitepress-plugin-multi-framework-demo'
import { defineConfig } from 'vitepress'

const demos = multiFrameworkDemo({
  examplesDir: fileURLToPath(new URL('../examples', import.meta.url)),
})

export default defineConfig({
  srcDir: 'src',
  markdown: {
    config(md) {
      md.use(demos.markdownPlugin)
    },
  },
  vite: {
    plugins: [demos.vitePlugin],
  },
})
```

### 2. 按组件和用例组织源码

```text
站点根目录/
├── .vitepress/
│   └── config.mts
├── examples/
│   └── button/
│       └── basic/
│           ├── Demo.vue
│           ├── Demo.tsx
│           ├── demo.component.ts
│           ├── labels.ts
│           └── styles.css
└── src/
    └── components/
        └── button.md
```

插件从 `examplesDir` 扫描两级目录，用 `<组件>-<用例>` 生成 ID。`button/basic/` 注册为 `button-basic`，同一组件的另一个用例可以放在 `button/disabled/`，其 ID 为 `button-disabled`。

在用例目录顶层为每个所支持的框架放置一个入口。插件按文件后缀识别框架。单框架示例可在 `MultiFrameworkExamplePreview` 上用 `framework="vue"` 固定预览与源码插槽。

| 框架 | 入口后缀 | 本例文件名 | 导出约定 |
| --- | --- | --- | --- |
| Vue | `.vue` | `Demo.vue` | Vue 单文件组件 |
| React | `.tsx` | `Demo.tsx` | 默认导出，或与文件名对应的命名导出 `Demo` |
| Angular | `.component.ts` | `demo.component.ts` | 默认导出，或与文件名对应的命名导出 `Demo`。组件应为 standalone |

使用默认导出时，React 和 Angular 的组件名可自由选择。使用命名导出时，插件去掉入口后缀，再将文件名转为 PascalCase，例如 `sender-demo.component.ts` 对应 `SenderDemo`。同框架的辅助组件可放进 `parts/` 等子目录，通过相对路径导入，顶层保留单个入口。

### 3. 实现三端示例

以下五个文件均放在 `examples/button/basic/`。三端共享按钮文案和样式，初始都显示「点击次数：0」，每点击一次加一。

**`labels.ts`**

```ts
export const buttonLabel = '点击次数'
```

**`styles.css`**

```css
.demo-button {
  padding: 0.5rem 0.75rem;
  border-radius: 0.375rem;
}
```

**`Demo.vue`**

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { buttonLabel } from './labels'

const count = ref(0)
</script>

<template>
  <button class="demo-button" type="button" @click="count++">
    {{ buttonLabel }}：{{ count }}
  </button>
</template>

<style scoped>
/* @example-styles */
</style>
```

**`Demo.tsx`**

```tsx
import { useState } from 'react'
import { buttonLabel } from './labels'

export default function Demo() {
  const [count, setCount] = useState(0)

  return (
    <>
      <button className="demo-button" type="button" onClick={() => setCount(count + 1)}>
        {buttonLabel}：{count}
      </button>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
```

**`demo.component.ts`**

```ts
import { Component, signal } from '@angular/core'
import { buttonLabel } from './labels'

@Component({
  selector: 'demo-button',
  standalone: true,
  template: `
    <button class="demo-button" type="button" (click)="count.set(count() + 1)">
      {{ label }}：{{ count() }}
    </button>
  `,
  styles: `
    /* @example-styles */
  `,
})
export class Demo {
  readonly label = buttonLabel
  readonly count = signal(0)
}
```

使用共享的 `styles.css` 时，在每个入口的样式区单独写一行 `/* @example-styles */`。文档代码区会显示处理后的样式。仅使用入口自己的样式时，可以省略共享文件和标记。

### 4. 在 Markdown 内放置切换器并引用示例

将以下内容保存为 `src/components/button.md`。插件会为 Markdown 页面导入这两个组件。切换器通过默认插槽提供 `framework`，文档把它传给预览组件。这种用法可以直接用在单个页面。

```md
# Button

<MultiFrameworkSwitcher v-slot="{ framework }">

## 基础用法

<MultiFrameworkExamplePreview example="button-basic" :framework="framework" title="Button 基础用法">

<template #vue>

<<< ../../examples/button/basic/Demo.vue

</template>

<template #react>

<<< ../../examples/button/basic/Demo.tsx

</template>

<template #angular>

<<< ../../examples/button/basic/demo.component.ts

</template>

</MultiFrameworkExamplePreview>

</MultiFrameworkSwitcher>
```

| 写在哪里 | 决定什么 | 本例 |
| --- | --- | --- |
| 配置中的 `examplesDir` | 插件从哪个目录登记用例 | `<站点根目录>/examples` |
| 预览组件的 `example` 和 `:framework` | iframe 加载哪个已登记的用例和框架 | `button-basic` 加上当前的 `vue`、`react` 或 `angular` |
| 框架插槽中的 `<<<` | 代码区显示哪个入口文件 | `#react` 中的 `../../examples/button/basic/Demo.tsx` |

`<<<` 的相对路径从当前 Markdown 文件所在目录计算。这里从 `src/components/` 回到站点根目录，再进入 `examples/button/basic/`。如果改用 VitePress 的 `@/`，它会从 `srcDir` 指定的源码根目录解析，本例中对应 `src/`。把三个插槽都指向 `example` 对应目录里的三端入口，预览和源码就会同步切换。[VitePress 源码引用语法](https://vitepress.dev/guide/markdown#import-code-snippets)

同一页有多个用例时，可继续在这一个 `MultiFrameworkSwitcher` 内添加 `MultiFrameworkExamplePreview`。每个预览使用自己的用例 ID 和源码路径，共用插槽提供的 `framework`。

`description` 在预览和操作栏之间显示一段说明。需要自行排版标题和说明时，用 `details` 插槽替换这一区域。

### 5. 启动和验证

```sh
pnpm exec vitepress dev
```

打开终端提示的站点地址下的 `/components/button.html`。逐个切换三个框架，点击按钮应看到计数更新。点「查看代码」，代码区应显示当前框架入口和被入口引用的 `labels.ts`。生产构建可用 `pnpm exec vitepress build` 检查，默认会把预览产物写入站点输出目录的 `_examples/`。

切换框架时，预览会在加载蒙版下保留上一框架的画面。目标示例完成首次渲染后切换到新画面。加载失败或超时时，预览会移除旧画面，并提供「重新加载」。

如果构建提示缺少框架入口，检查文件后缀和所在层级。如果预览可运行但代码区显示错文件，检查对应框架的插槽名和 `<<<` 路径。

## 在左侧导航栏放置框架切换器

当切换器和示例分别位于侧栏和正文时，用客户端插件在 VitePress 应用内共享当前框架。侧栏使用默认主题的 `sidebar-nav-before` 插槽。

1. 在 `.vitepress/config.mts` 的 `defineConfig` 中配置侧栏。按本文的目录结构，可添加 `themeConfig: { sidebar: [{ text: 'Button', link: '/components/button' }] }`。
2. 在 `.vitepress/theme/index.ts` 中安装客户端插件并扩展默认布局。插件会注册 `MultiFrameworkSwitcher`，布局中可以直接使用。

```ts
import { multiFrameworkDemoClient } from '@opentiny/vitepress-plugin-multi-framework-demo/client'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app, router }) {
    app.use(multiFrameworkDemoClient, router)
  },
} satisfies Theme
```

3. 在 `.vitepress/theme/Layout.vue` 中把切换器放在侧栏导航项上方。

```vue
<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
</script>

<template>
  <DefaultTheme.Layout>
    <template #sidebar-nav-before>
      <MultiFrameworkSwitcher variant="select" />
    </template>
  </DefaultTheme.Layout>
</template>
```

4. 在 `src/components/button.md` 中移除包裹正文的 `MultiFrameworkSwitcher` 起止标签，把预览组件的开始标签改为 `<MultiFrameworkExamplePreview example="button-basic" title="Button 基础用法">`。保留三个源码插槽及原有的 `<<<` 路径。预览会从应用读取当前框架。

也可以同时保留侧栏切换器和 Markdown 中原有的插槽写法。两处控件共用同一框架状态，任一处切换都会更新另一处，并同步更新预览和源码。显式传入 `:framework` 时，预览以传入值为准，可以继续绑定插槽变量，也可以给单个示例指定框架。

示例缺少当前框架的入口时，跟随全站框架状态的预览会使用一个可用入口，源码和 Playground 也会使用实际显示的框架。显式传入 `framework` 时，示例必须提供该框架的入口。

当前页面的 `?framework=react` 等查询参数支持直链、刷新和浏览器前进后退。进入未指定框架的页面时，应用默认选中 Vue。

## 组织多文件示例

本例的 `./labels` 相对于三端入口文件解析。更大的用例可以把辅助模块、模板和资源放在同一用例目录的子目录里，例如 `./parts/labels` 或 `./assets/icon.svg`。本地依赖须使用相对路径并留在当前用例目录内。CSS 的 `url(...)` 资源地址可以用 `%20` 表示文件名中的空格，例如 `url('./assets/demo%20icon.svg')` 对应 `assets/demo icon.svg`。在 `@import` 中使用带引号的实际文件名。组件库等 npm 依赖由站点安装。

从入口完整引用源码时，插件会沿受支持的静态引用收集可显示的本地文本文件，自动生成文件标签页。保持每个框架插槽中的 `<<<` 指向完整入口，使用 `#region` 或套用手写的 `code-group` 时由文档自行组织代码区。

共享样式含相对资源时，React 和 Angular 的入口会导入独立的 `styles.css`，代码区也会列出它。JSX 中以字符串直接填写的本地图片地址（如 `<img src="./assets/icon.svg" />`）会转换为 `new URL(..., import.meta.url)`。使用 JSX 表达式传值时，可以自行调用该 API 并将结果的 `.href` 传给图片。Angular 模板中的图片可以在组件里用同样的方式生成 URL，再通过 `[src]` 绑定。

Angular 组件在 `styles` 中内联 CSS 时，相对资源路径以组件文件为基准。通过 `styleUrl` 或 `styleUrls` 引用 CSS 时，相对资源路径以包含引用的 CSS 文件为基准。本地 `@import` 样式使用组件的样式作用域，浏览器按源码中的顺序和条件加载本地及远程导入。若预览页面配置了内容安全策略（CSP），本地 `@import` 需要预览页面的 `style-src` 允许 `data:` 样式表。

## 框架切换器样式

`MultiFrameworkSwitcher` 默认使用按钮组（`variant="buttons"`）。空间较窄的页面可使用原生下拉框（`variant="select"`）。两种样式都可放在 Markdown 或侧栏中，并用 URL 的 `framework` 参数记录选择。

切换器放在文档正文中时，标签恰好为 `Vue`、`React` 和 `Angular` 的 VitePress `code-group` 会同步显示所选框架。点击任一组的框架标签也会切换同页的预览和其他框架代码组。示例源码区的文件标签独立切换。

在上面的 Markdown 示例中，把开始标签改为 `<MultiFrameworkSwitcher variant="select" v-slot="{ framework }">` 即可切换成下拉框。

语义变量默认引用 VitePress 主题。可在站点主题样式的 `:root` 或包裹切换器的容器上覆盖它们。

| CSS 变量                                                                          | 用途                         |
| --------------------------------------------------------------------------------- | ---------------------------- |
| `--mf-demo-switcher-bg`、`--mf-demo-switcher-border`、`--mf-demo-switcher-radius` | 两种控件的背景、边框和外圆角 |
| `--mf-demo-switcher-text`                                                         | 普通按钮文字和下拉框箭头     |
| `--mf-demo-switcher-hover-text`                                                   | 普通按钮的悬停文字           |
| `--mf-demo-switcher-selected-text`                                                | 选中按钮和下拉框当前值的文字 |
| `--mf-demo-switcher-selected-bg`                                                  | 选中按钮的背景               |
| `--mf-demo-switcher-focus-ring`                                                   | 两种控件的键盘焦点描边       |

```css
:root {
  --mf-demo-switcher-radius: 8px;
  --mf-demo-switcher-focus-ring: var(--vp-c-brand-2);
}
```

## 接入 Playground

站点已有 Playground 页面时，在 `multiFrameworkDemo` 的选项中加入 `playground: { path: '/playground.html', examples: ['button-basic'] }`。插件为指定的自动注册用例提供 Playground 入口，链接包含当前用例的 `example` 和 `framework` 查询参数。此前通过 `showPlayground` 启用入口的站点可改用这两个配置项。

Playground 可从站点预览路径下的 `playground.json` 读取初始源码，默认地址为 `/_examples/playground.json`，部署到子路径时加上站点的 `base`。数据按用例 ID 和框架索引。每项包含入口文件名 `entry`，以及以用例内相对路径为键的文本源码 `files`。Playground 需要自行提供源码引用的 PNG 等二进制资源，并让这些资源可通过源码中的路径加载。

如果 Playground 使用 URL 片段保存项目，可以通过 `playground.projectLinks` 提供按用例 ID 和框架索引的片段。该选项也接受一个函数，输入为 `examples` 选中的源码快照，输出为同样结构的片段映射。使用函数时，开发模式会在这些链接变化后刷新文档页面，生产构建会使用与预览相同的源码快照。

独立构建的 Playground 也可以在 Node.js 中从 `@opentiny/vitepress-plugin-multi-framework-demo/playground-sources` 导入 `collectPlaygroundExamples(examplesDir, ['button-basic'])`，用同样的规则收集源码。站点负责编辑器、浏览器编译和运行时依赖。

## 架构与工作原理

`multiFrameworkDemo()` 返回一对配合使用的插件。Vite 插件准备可运行的预览和用于展示的源码，Markdown 插件将源码接入文档。两者复用同一份示例目录和处理后的样式。

```mermaid
flowchart LR
  Examples["三端入口、样式和本地依赖"] --> Vite["Vite 插件"]
  Vite --> Preview["预览入口和框架模块"] --> Frame["iframe 预览"]
  Vite --> Sources["处理后的源码和文件列表"] --> Markdown["文档代码区"]
  Framework["当前框架"] --> Frame
  Framework --> Markdown
```

1. **准备示例。** Vite 插件扫描 `examplesDir`，收集入口和本地依赖，按用例 ID 和框架生成注册表。Vue 单文件组件和 React TSX 由 Vite 转换。Angular 组件及其模板先由 Angular 编译器生成 JavaScript，再交给 Vite。[示例准备与编译](./src/build/snapshot.ts)
2. **生成代码区。** Markdown 插件把 `<<<` 引用指向处理后的源码。入口引用了可展示的本地文件时，插件可以将它们和入口一起展开为文件标签页。[Markdown 插件](./src/index.ts)
3. **运行预览。** 预览接近半个视口时进入加载队列。每个文档页最多同时启动三个预览，已进入视口的等待项优先。独立页形如 `_examples/button-basic/?framework=react`。预览页按用例和框架找到入口，在自己的文档中挂载组件，并向 `MultiFrameworkExamplePreview` 报告实际使用的框架。预览组件用这个值选择源码插槽和 Playground 入口。依赖视口高度布局的示例可以给 `MultiFrameworkExamplePreview` 设置 `:height`，以像素指定 iframe 高度。需要随内容增长时用 `:min-height` 设置下限。原生 HTML 可以通过 `src` 指向同源的独立页面。[预览组件](./src/components/ExamplePreview.vue) · [预览运行时](./src/preview/preview.ts)

开发时，VitePress 将预览请求代理到本地 Vite 服务，示例文件变化会触发重新准备。生产构建将预览 HTML、脚本和样式写入站点的静态输出，默认位于 `_examples/`。[Vite 插件](./src/build/vitepress.ts)

## 运行环境

`examplesDir` 可以指向共享的源码目录。各站点在本地 `.vitepress/.multi-framework-demo/` 中生成独立的临时产物，可将此目录加入 Git 忽略列表。框架运行时从消费站点解析。在 pnpm workspace 中，构建预览时用到的 `@angular/compiler-cli` 从插件包解析，使用插件声明的开发依赖版本。

开发预览默认监听 `4318`，并行运行多个站点时可用 `previewPort` 指定不同端口。`previewPath` 默认是 `_examples`，可改为一个独立目录名。这个目录由预览独占，站点路由、公共文件或构建资产占用该路径时，插件会报错。

插件使用 VitePress 的 SPA 构建模式。代码区沿用默认主题的多文件标签样式，自定义主题需要提供相应样式。

站点可通过 `previewVite` 向独立预览构建传入 `resolve`、`define` 和 `plugins`，例如复用站点的模块别名。

### 复用站点已有的 Vue 示例

`vueExamplesDir` 指向包含 Vue 单文件组件的目录。插件使用相对路径作为用例 ID，例如 `bubble/basic.vue`，为它生成 `_examples/bubble/basic/` 页面。Vue 用例通过懒加载注册表接入，与三端用例共用预览构建。自动注册的 `examplesDir` 由三端预览处理，Vue 文件扫描会跳过该目录。Vue 源码仍可以由现有的 Markdown 插件展示。

`previewSetup` 可以指向站点预览模块。模块导出 `setupPreview()` 和 `wrapVue(component)`。前者在 iframe 中初始化主题等文档环境，后者在挂载 Vue 示例前应用站点提供的组件包装。其他框架使用原有挂载方式。

配置自定义 `registry` 时，文档通过 `_examples/index.html?example=button-basic&framework=react` 这样的查询入口嵌入示例，同时配置 `vueExamplesDir` 时也使用这个入口。查询入口优先查找注册表。用例未登记或注册表加载失败时，查询入口可使用对应的 Vue 文件。Vue 独立页可直接打开并渲染对应文件。自动注册的用例也支持查询入口。完整的路径和加载约束见[预览契约](SPEC.md)。
