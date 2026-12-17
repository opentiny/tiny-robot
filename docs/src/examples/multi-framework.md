# 三端示例

选择 Vue、React 或 Angular 切换示例。展开「查看代码」查看对应框架的用法。React 与 Angular 示例使用 TinyRobot 工作区包。

<MultiFrameworkSwitcher />

## 计数器

<MultiFrameworkExamplePreview example="multi-framework-counter" title="计数器">

<template #vue>

<<< ../../demos/multi-framework/counter/basic/Counter.vue

</template>
<template #react>

<<< ../../demos/multi-framework/counter/basic/Counter.tsx

</template>
<template #angular>

<<< ../../demos/multi-framework/counter/basic/counter.component.ts

</template>

</MultiFrameworkExamplePreview>

## 图标按钮

点击「编辑消息」显示输入框。通过按钮的 `aria-label` 指明操作，再用 `size` 和 `svgSize` 分别设置按钮与图标的尺寸。Angular 在原生按钮上使用 `trIconButton`，并把图标放在按钮内。

<MultiFrameworkExamplePreview example="icon-button-basic" title="图标按钮">

<template #vue>

<<< ../../demos/multi-framework/icon-button/basic/IconButton.vue

</template>
<template #react>

<<< ../../demos/multi-framework/icon-button/basic/IconButton.tsx

</template>
<template #angular>

<<< ../../demos/multi-framework/icon-button/basic/icon-button.component.ts

</template>

</MultiFrameworkExamplePreview>

## 局部主题

点击按钮切换示例卡片的亮色和暗色模式。`targetElement` 指定应用主题的 DOM 元素，子组件通过各自框架的 `useTheme` 读取并切换颜色模式。浮层挂载到同一目标内即可继承该主题。

<MultiFrameworkExamplePreview example="theme-provider-basic" title="局部主题">

<template #vue>

<<< ../../demos/multi-framework/theme-provider/basic/ThemeProvider.vue

</template>
<template #react>

<<< ../../demos/multi-framework/theme-provider/basic/ThemeProvider.tsx

</template>
<template #angular>

<<< ../../demos/multi-framework/theme-provider/basic/theme-provider.component.ts

</template>

</MultiFrameworkExamplePreview>
