---
id: DEC-0005
status: Proposed
date: 2026-12-18
scope: docs, vitepress-plugin-multi-framework-demo
supersedes: []
superseded_by: ''
related: ['#590']
---

# DEC-0005 通过同源独立页面提供文档示例预览

## Context

组件文档把交互示例嵌在正文中。读者连续滚动时需要提前看到可操作的示例，各示例也需要保留独立的交互状态和文档环境。原型验证了将独立页面作为同一次构建的产物，并在半屏范围内调度 iframe 的体验。

## Decision

- 多框架 Demo 插件从注册表派生独立预览页面。同一站点的页面由一次 Vite 构建生成，复用带内容哈希的资源。
- 文档使用同源 `/demos/` 路径嵌入预览，通过示例页面的 `framework` 查询参数选择框架。
- 示例靠近半个视口时进入共享队列，同时最多启动三个预览。在等待者中优先启动进入视口的示例。

## Alternatives

- 单个 iframe 承载整组示例会绑定正文与 iframe 的布局，并限制分散在多个标题之间的示例独立显示。
- 分别构建 Vue、React 和 Angular 预览站需要多套入口、主题与 iframe 消息处理，也会把公共资源分到多个构建结果。

## Consequences

- 静态预览 URL 可以直接打开，也可用于独立验收。每个 iframe 仍有自己的文档和框架应用实例。
- 慢网下可见预览可能先进入等待队列。其加载提示持续到预览就绪或失败。
- 重型依赖的首次执行与二次网络请求属于示例本身的初始化成本。应分别测量 iframe 就绪与示例可操作时机。

## References

- [预览契约](../../packages/vitepress-plugin-multi-framework-demo/SPEC.md)
- [问题 #590](https://github.com/opentiny/tiny-robot/issues/590)
