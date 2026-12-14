# VitePress 多框架 Demo 插件

在同一份 VitePress 组件文档中切换 Vue、React 和 Angular，同步查看 iframe 预览与示例源码。

## 安装

在本仓库根目录打包插件，或在同一 pnpm workspace 中把 `@opentiny/vitepress-plugin-multi-framework-demo` 声明为 `workspace:*` 开发依赖，再从根目录构建该插件。

```sh
pnpm --filter @opentiny/vitepress-plugin-multi-framework-demo pack
```

在独立的 VitePress 项目根目录安装 tarball 和宿主依赖。以下命令使用本原型依赖的版本，tarball 路径以打包输出为准。

```sh
pnpm add -D /path/to/opentiny-vitepress-plugin-multi-framework-demo-0.0.0.tgz \
  vitepress@1.6.4 vite@6.4.6 typescript@5.9.3 @types/node@22.20.8 vue@3.5.41 \
  react@18.3.1 react-dom@18.3.1 @types/react@18.3.32 \
  @angular/core@20.3.35 @angular/common@20.3.35 @angular/compiler@20.3.35 \
  @angular/compiler-cli@20.3.35 @angular/platform-browser@20.3.35 rxjs@7.8.2
```

Node.js 版本要求见 [package.json](./package.json)。示例使用的组件库依赖由宿主项目安装。使用 VitePress 1.6.4 且开启严格 peer 依赖校验时，选用上面的 React 18 组合。使用 React 19 时，VitePress 的 DocSearch 传递依赖仍会报告 React 版本冲突。

## 配置 VitePress

在宿主的 `.vitepress/config.mts` 中指定示例根目录，注册同一个插件实例提供的两个入口。沿用站点已有的 `vitepress dev` 和 `vitepress build` 命令。

```ts
import { fileURLToPath } from 'node:url'
import { multiFrameworkDemo } from '@opentiny/vitepress-plugin-multi-framework-demo'
import { defineConfig } from 'vitepress'

const demos = multiFrameworkDemo({
  examplesDir: fileURLToPath(new URL('../examples', import.meta.url)),
})

export default defineConfig({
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

## 添加示例

按 `examples/<组件>/<用例>/` 放置三个入口。例如，`examples/button/basic/` 注册为 `button-basic`。

| 框架    | 入口                | 导出                      |
| ------- | ------------------- | ------------------------- |
| Vue     | `Demo.vue`          | Vue 单文件组件            |
| React   | `Demo.tsx`          | 默认导出或命名导出 `Demo` |
| Angular | `demo.component.ts` | 默认导出或命名导出 `Demo` |

各入口的样式区预留一行 `/* @example-styles */`。插件会将当前用例的 `styles.css` 注入这行，代码区也会显示注入后的结果。辅助文件放在同一用例目录，用相对路径引用。共享样式含相对资源时，React 和 Angular 的入口会导入独立的 `styles.css`，代码区会将它列为一个文件。JSX 的静态本地图片地址会转换为 `new URL(..., import.meta.url)`。Angular 模板中的图片可以先在组件里用同样的方式生成 URL，再通过 `[src]` 绑定。

需要在页面里使用示例时，用 `MultiFrameworkSwitcher` 取得当前框架，将它和用例 ID 传给 `MultiFrameworkExamplePreview`，再在 `#vue`、`#react`、`#angular` 插槽里用 VitePress 的 `<<<` 分别引用入口源码。

## 框架切换器样式

`MultiFrameworkSwitcher` 默认使用按钮组（`variant="buttons"`）。空间较窄的页面可使用原生下拉框（`variant="select"`）。两种样式都通过默认插槽提供 `framework`，并用 URL 的 `framework` 参数记录选择。

```vue
<MultiFrameworkSwitcher variant="select" v-slot="{ framework }">
  <MultiFrameworkExamplePreview example="button-basic" :framework="framework" title="Button 基础用法" />
</MultiFrameworkSwitcher>
```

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

Playground 可从站点预览路径下的 `playground.json` 读取初始源码，默认地址为 `/_examples/playground.json`，部署到子路径时加上站点的 `base`。数据按用例 ID 和框架索引。每项包含入口文件名 `entry`，以及以用例内相对路径为键的源码 `files`。

独立构建的 Playground 也可以在 Node.js 中从 `@opentiny/vitepress-plugin-multi-framework-demo/playground-sources` 导入 `collectPlaygroundExamples(examplesDir, ['button-basic'])`，用同样的规则收集源码。站点负责编辑器、浏览器编译和运行时依赖。

## 运行环境

`examplesDir` 可以指向共享的源码目录。各站点在本地 `.vitepress/.multi-framework-demo/` 中生成独立的临时产物，可将此目录加入 Git 忽略列表。框架运行时和 Angular 编译依赖从消费站点解析。

开发预览默认监听 `4318`，并行运行多个站点时可用 `previewPort` 指定不同端口。`previewPath` 默认是 `_examples`，可改为一个独立目录名。这个目录由预览独占，站点路由、公共文件或构建资产占用该路径时，插件会报错。

插件使用 VitePress 的 SPA 构建模式。代码区沿用默认主题的多文件标签样式，自定义主题需要提供相应样式。
