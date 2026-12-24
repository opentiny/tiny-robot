---
component: IconButton
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot-styles'
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-react'
  - '@opentiny/tiny-robot-angular'
decisions: [DEC-0001, DEC-0002, DEC-0003, DEC-0004]
---

# IconButton 规格

IconButton 在原生按钮上渲染一个图标，用于执行单个操作。尺寸换算和样式在三端共享。

## 公开契约

| 参数      | 默认值  | 行为           |
| --------- | ------- | -------------- |
| `size`    | `24px`  | 按钮宽高       |
| `svgSize` | `16px`  | 图标宽高和字号 |
| `rounded` | `false` | 切换为全圆角   |

尺寸接受数字、数字字符串或 CSS 尺寸。数字和数字字符串使用 px，空字符串使用 0px。

图标渲染点只接收内容。`svgSize` 设置图标的宽高和字号，各框架的用法如下。

- Vue 的 `IconButton`、`TrIconButton` 通过 `icon` 接收组件或 VNode。按钮以 `style` 传入尺寸。自定义组件需将样式透传到图标根元素。设置 `inheritAttrs: false` 时，可在根元素绑定 `v-bind="$attrs"`。
- React 的 `IconButton`、`TrIconButton` 通过 `icon` 接收一个 React 元素，支持按钮 ref。
- Angular 的 `TrIconButtonDirective` 直接应用于 `button[trIconButton]`，图标作为按钮的直接子元素传入。内置 SVG 描述符通过 `TrSvgIconDirective` 渲染。

React 和 Angular 的共享样式将 `svgSize` 应用于按钮的直接子元素，优先于图标自带的普通内联尺寸。

## DOM 与交互

按钮接收使用方提供的可访问名称、`disabled` 和原生按钮属性。原生按钮负责 Tab 焦点顺序、Enter 和 Space 激活、禁用及表单行为。组件沿用浏览器的输入法与激活行为。按钮点击后由宿主处理原生事件。

普通背景 `--tr-icon-button-bg` 沿 DOM 继承。嵌套区域需要透明背景时，可在该区域显式设置 `--tr-icon-button-bg: transparent`。

悬停时优先使用按钮或祖先显式设置的 `--tr-icon-button-hover-bg`，嵌套主题继续继承该值。未指定时，默认悬停色取自最近的 `:root`、`[data-tr-theme]` 或 `[data-tr-color-mode]` 上的 `--tr-container-bg-hover`。普通容器可通过 `--tr-icon-button-hover-bg` 单独调整按钮悬停色。

## 验收

[共享 E2E](../../../test/multi-framework/icon-button.e2e.spec.ts) 验证名称、原生键盘激活、禁用和自定义图标尺寸。[Vue CT 与类型测试](../../../test/component/icon-button) 验证既有用法。
