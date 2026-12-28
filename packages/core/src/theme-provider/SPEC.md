---
component: ThemeProvider
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot-styles'
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-react'
  - '@opentiny/tiny-robot-angular'
decisions: [DEC-0001, DEC-0003, DEC-0004]
---

# ThemeProvider 规格

ThemeProvider 将主题与颜色模式应用到指定 DOM 目标，为后代组件提供读取和更新当前主题的接口。嵌套的消费者读取最近的 Provider。

## 数据与交互

- 默认目标为 `html`，主题默认为空字符串，颜色模式默认为 `auto`。目标通过 CSS 选择器查找。
- `light` 和 `dark` 直接生效。`auto` 跟随 `prefers-color-scheme`，系统偏好不可用时解析为 `light`。切换命令基于当前解析值选择相反的显式模式。
- 可选存储在初始化时恢复主题数据，默认键为 `tiny-robot-theme-data`。每次生效值更改后合并对应字段，保留同一记录中的其他字段。不同作用域使用各自的目标和存储键。存储读写失败时，当前界面仍可切换主题。后续变更只保存本次变化的字段，不自动重试之前失败的写入。
- Vue 沿用 `theme`、`colorMode` 的 `v-model` 绑定及 `useTheme` 契约。React 和 Angular 的受控字段以输入值为准，操作发出更新请求，应用采纳后才更新目标与存储。省略受控输入时，按存储值、对应默认输入、组件默认值的顺序初始化。
- Vue 和 React 提供默认插槽或 children。Angular 通过内容投影接收子节点。应用可以通过各框架的 `useTheme` 读取主题、颜色模式、解析值和系统值，并调用 `setTheme`、`setColorMode`、`toggleColorMode`。组件本身没有键盘快捷键。

## DOM 与资源

Provider 在目标写入 `data-tr-theme` 和 `data-tr-color-mode`。主题 CSS 变量沿实际 DOM 继承。浮层应挂载在预期的目标范围内，浮层由创建它的组件管理。Angular 宿主使用 `display: contents`，Vue 和 React 直接渲染内容。

每个 Provider 在浏览器挂载时管理自己的系统颜色模式订阅，卸载时移除订阅。目标存续时保留最后应用的属性，与 Vue 基线一致。React 服务端渲染使用默认值或显式输入，浏览器挂载后读取系统和存储。

## 验收

[共享 E2E](../../../test/multi-framework/theme-provider.e2e.spec.ts) 验证嵌套目标、存储隔离、浮层换肤与卸载。[Vue CT 与类型测试](../../../test/component/theme-provider) 验证既有绑定及辅助函数。
