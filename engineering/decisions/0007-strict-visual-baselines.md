---
id: DEC-0007
status: Proposed
date: 2026-12-24
scope: test, components, docs
supersedes: []
superseded_by: ''
related: ['DEC-0004']
---

# DEC-0007: 视觉基线计入抗锯齿像素并固定 TinyVue 版本

## Context

Playwright 1.62 的内置截图断言即使将色差阈值降为零，也会忽略被判定为抗锯齿的边缘像素。
同一份 TinyRobot 源码还可能因本地锁文件和 CI 解析的 TinyVue 版本不同而出现字号差异。

## Decision

- 在固定 Linux AMD64 环境中保留浏览器抗锯齿渲染，使用 pixelmatch 的 `threshold: 0` 和 `includeAA: true` 比较稳定截图。尺寸变化或一个有效差异像素就触发失败。
- 组件、文档和测试包使用相同的 TinyVue 精确版本，工作区同时固定提供默认样式的 `@opentiny/vue-theme`。升级时一起更新并检查视觉影响。

## Alternatives

- 仅降低 Playwright 色差阈值仍会漏掉边缘变化。
- 保留非零色差容忍会漏掉细微的主题色变化，在三轮固定环境验证中也未减少基线失败。

## Consequences

- 共享测试工具负责截图稳定性、差异图与候选基线生成。仅受控更新流程生成候选图，普通 CI 只读。
- 固定直接依赖无法锁定全部传递依赖。出现差异时先核查构建依赖、场景状态和渲染环境。

## References

- [视觉比较实现](../../packages/test/visual/helpers/strictScreenshot.ts)
- [候选基线工作流](../../.github/workflows/visual-update.yml)
