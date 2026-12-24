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

尺寸接受数字、数字字符串或 CSS 尺寸。数字和数字字符串使用 px，空字符串使用 0px。图标根元素的宽高和字号由 `svgSize` 统一指定，优先于图标自带的普通内联尺寸。

Vue 保留 `IconButton`、`TrIconButton` 和原有 `icon` prop，支持 Vue 组件和 VNode。React 暴露 `IconButton`、`TrIconButton` 及按钮 ref，通过 `icon` 传入一个 React 元素。Angular 的 `TrIconButtonDirective` 直接应用于 `button[trIconButton]`，图标作为按钮的直接子元素传入。Angular 内置 SVG 描述符通过 `TrSvgIconDirective` 渲染。图标渲染点只接收内容。

## DOM 与交互

按钮接收使用方提供的可访问名称、`disabled` 和原生按钮属性。原生按钮负责 Tab 焦点顺序、Enter 和 Space 激活、禁用及表单行为。组件沿用浏览器的输入法与激活行为。按钮点击后由宿主处理原生事件。

普通背景 `--tr-icon-button-bg` 沿 DOM 继承，嵌套区域可显式覆盖。悬停背景默认使用所在区域的 `--tr-container-bg-hover`。

## 验收

[共享 E2E](../../../test/multi-framework/icon-button.e2e.spec.ts) 验证名称、原生键盘激活、禁用和自定义图标尺寸。[Vue CT 与类型测试](../../../test/component/icon-button) 验证既有用法。
