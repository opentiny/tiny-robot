---
outline: deep
---

# ThemeProvider

`ThemeProvider` 为整个应用或指定区域设置主题和亮暗配色。下方示例可以切换 Vue、React 和 Angular。React 与 Angular 示例使用 TinyRobot 工作区包。

<MultiFrameworkSwitcher />

## 设置区域主题

用 `ThemeProvider` 包裹需要读取或切换主题的组件，再通过 `targetElement` 指定应用主题的元素。默认目标为 `html`。Provider 将主题名称写入目标的 `data-tr-theme`，将实际配色写入 `data-tr-color-mode`。

示例将主题限定在卡片内。点击按钮切换主题，卡片背景随 CSS 变量变化。Vue 用 `theme` 设置初始主题。React 和 Angular 用 `defaultTheme` 设置可由子组件切换的初始值。

<DocsDemo
  entry="theme-provider/Theme.vue"
  files="theme-provider/ThemeComp.vue"
  react="theme-provider/theme/Theme.tsx"
  angular="theme-provider/theme/theme.component.ts"
  shared-files="theme-provider/theme-demo.css"
/>

示例样式通过 `[data-tr-theme='custom-theme']` 覆盖自定义主题的变量，还可以与 `[data-tr-color-mode='dark']` 组合，为暗色模式设置单独的配色。Vue 从组件库样式读取默认变量。React 和 Angular 应用可引入 `@opentiny/tiny-robot-styles/tokens.css`，再加载自己的主题样式。

## 切换颜色模式

`colorMode` 可以是 `light`、`dark` 或 `auto`。默认值 `auto` 跟随系统配色，`resolvedColorMode` 提供实际生效的 `light` 或 `dark`。点击「切换亮暗配色」可从当前实际配色切到另一种配色，点击「跟随系统」可恢复 `auto`。

<DocsDemo
  entry="theme-provider/ColorMode.vue"
  files="theme-provider/ColorModeComp.vue"
  react="theme-provider/color-mode/ColorMode.tsx"
  angular="theme-provider/color-mode/color-mode.component.ts"
  shared-files="theme-provider/theme-demo.css"
/>

## 嵌套主题

子组件通过 `useTheme` 读取距离自己最近的 Provider。为内外 Provider 指定不同目标后，可以独立切换两个区域。示例的内层区域以默认主题开始。

CSS 变量沿实际 DOM 继承。使用浮层时，将它挂载到预期的主题目标内。

<DocsDemo
  entry="theme-provider/NestedTheme.vue"
  files="theme-provider/ThemeComp.vue"
  react="theme-provider/nested/NestedTheme.tsx"
  angular="theme-provider/nested/nested-theme.component.ts"
  shared-files="theme-provider/theme-demo.css"
/>

## 保存主题设置

传入 `storage` 和 `storageKey` 后，Provider 会把生效的主题和颜色模式保存到指定的存储项中。每个需要独立保存设置的区域使用不同的键。切换下方示例的主题或配色，再刷新页面即可查看恢复结果。

<DocsDemo
  entry="theme-provider/Storage.vue"
  files="theme-provider/StorageComp.vue"
  react="theme-provider/storage/Storage.tsx"
  angular="theme-provider/storage/storage.component.ts"
  shared-files="theme-provider/theme-demo.css"
/>

## API

### 组件入口

| 环境        | 导入路径                                    | 组件                                                        |
| ----------- | ------------------------------------------- | ----------------------------------------------------------- |
| Vue 3       | `@opentiny/tiny-robot`                      | `TrThemeProvider` 或 `ThemeProvider`                        |
| React 18+   | `@opentiny/tiny-robot-react/theme-provider` | `ThemeProvider` 或 `TrThemeProvider`                        |
| Angular 20+ | `@opentiny/tiny-robot-angular`              | 导入 `TrThemeProviderComponent`，使用 `<tr-theme-provider>` |

通过 Vue 默认插槽、React `children` 或 Angular 内容投影放入子组件。

### 属性与更新事件

| 属性               | 类型                                    | 默认值                    | 用途                                |
| ------------------ | --------------------------------------- | ------------------------- | ----------------------------------- |
| `targetElement`    | `string`                                | `'html'`                  | 应用主题的 DOM 目标选择器           |
| `theme`            | `string`                                | `''`                      | 主题名称，空字符串表示默认主题      |
| `colorMode`        | `'light' \| 'dark' \| 'auto'`           | `'auto'`                  | 颜色模式                            |
| `defaultTheme`     | `string`                                | `''`                      | React 和 Angular 的初始主题         |
| `defaultColorMode` | `'light' \| 'dark' \| 'auto'`           | `'auto'`                  | React 和 Angular 的初始颜色模式     |
| `storage`          | `Pick<Storage, 'getItem' \| 'setItem'>` | —                         | 可选存储，如浏览器的 `localStorage` |
| `storageKey`       | `string`                                | `'tiny-robot-theme-data'` | 保存数据的键                        |

- **Vue** 使用 `v-model:theme` 和 `v-model:colorMode` 同步状态。对应的事件为 `update:theme` 和 `update:colorMode`。
- **React** 传入 `theme` 或 `colorMode` 后，由父组件持有对应字段。Provider 通过 `onThemeChange(theme)` 或 `onColorModeChange(colorMode)` 请求更新。
- **Angular** 通过 `[theme]` 或 `[colorMode]` 绑定受控字段，通过 `(themeChange)` 或 `(colorModeChange)` 获取更新请求的 `$event`。也可以用 `[(theme)]` 或 `[(colorMode)]` 双向绑定。
- React 和 Angular 由应用接纳请求并传回值后才更新受控字段。省略受控输入时，Provider 优先恢复存储值，再使用对应的 `defaultTheme` 或 `defaultColorMode`。

### useTheme

在 Provider 的子组件中从对应框架的入口导入 `useTheme`。Vue 用组合式函数读取 Ref，React 用 Hook 读取值，Angular 在注入上下文中读取 Signal。

| 状态         | Vue                       | React               | Angular               |
| ------------ | ------------------------- | ------------------- | --------------------- |
| 当前主题     | `theme.value`             | `theme`             | `currentTheme()`      |
| 当前颜色模式 | `colorMode.value`         | `colorMode`         | `currentColorMode()`  |
| 实际配色     | `resolvedColorMode.value` | `resolvedColorMode` | `resolvedColorMode()` |
| 系统配色     | `systemColorMode.value`   | `systemColorMode`   | `systemColorMode()`   |

| 方法                      | 用途                               |
| ------------------------- | ---------------------------------- |
| `setTheme(theme)`         | 设置主题名称                       |
| `setColorMode(colorMode)` | 设置颜色模式                       |
| `toggleColorMode()`       | 按当前实际配色切换到另一种亮暗模式 |

在 Vue 中，方法返回 `boolean`。缺少 Provider 时，读取到的 Ref 为 `undefined`，调用方法会返回 `false` 并输出警告。React 和 Angular 中的方法返回 `void`。缺少 Provider 时，React 的 `useTheme` 返回 `undefined`，Angular 返回 `null`。
