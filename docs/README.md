# 文档

## 注意事项

### TinyRobot组件库组件导出格式说明
考虑到组件名可能存在的命名冲突、业界组件库通常做法与Vue 官方推荐的风格( kebab-case（如 `<tr-button>`）), 现有如下规范：
- 组件库同时导出不带前缀与带前缀两种格式的组件：如Bubble、TrBubble
- 推荐用户使用带前缀的组件名，如TrBubble，推荐用户使用kebab-case格式模板标签（如 `<tr-button>`），推荐用户按需引入组件
- 组件库全局注册组件时，使用带前缀的组件名：如TrBubble

### 示例代码中编写规范

将交互示例放在 `docs/demos/`，在 Markdown 中用 `<DocsDemo entry="组件目录/示例.vue" />` 引入。三端示例采用独立入口和共享样式，参见[三端示例源文件](src/examples/multi-framework.md)。
```vue
<!-- Xxx.vue -->
<template>
  <tr-bubble/> <!-- 使用 -->
  <bubble/>    <!-- 不推荐 -->
  <TrBubble/>  <!-- 不推荐 -->
  <Bubble/>    <!-- 不推荐 -->
</template>
<script setup>
import { TrBubble } from '@opentiny/tiny-robot'
</script>
```

对于简短Demo可以写在markdown中，需要注意标签规范：
markdown文件中可以直接引用模板标签，无需引入组件库：
```vue
<!-- xxx.md -->
<tr-bubble/> <!-- 使用 -->
<bubble/>    <!-- 不使用，构建报错 -->
<TrBubble/>  <!-- 不使用，构建报错 -->
<Bubble/>    <!-- 不使用，构建报错 -->
```

## 示例预览地址

文档使用同源 `/demos/` 下的独立预览页。例如，部署目录为 `/tiny-robot/alpha/` 时，Vue 气泡示例可以在 `/tiny-robot/alpha/demos/bubble/basic/` 直接打开。框架可通过 `?framework=react` 等参数选择。原来的 `_examples/index.html` 链接会跳转到新的查询入口。

本地构建完整文档时使用 `pnpm build:docs`，以同时生成三端适配器和预览需要的依赖。预览配置和加载行为见[多框架 Demo 插件](../packages/vitepress-plugin-multi-framework-demo/README.md)。

## 文档发布回滚

文档发布会保留发布分支上的已有文件。回滚后确认目标版本生成了哪些预览目录。若目标版本只发布 `_examples/`，从对应发布目录移除残留的 `demos/`；若目标版本没有多框架预览，移除对应目录下残留的 `demos/` 和 `_examples/`。部署完成后，验证目标版本的文档、预览和其他发布目录仍可访问，并确认已移除的预览地址返回 404。
