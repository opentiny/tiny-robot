---
domain: core-store-and-adapters
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-react'
  - '@opentiny/tiny-robot-angular'
decisions: [DEC-0001, DEC-0003, DEC-0004]
---

# Core Store 与框架适配契约

本文适用于采用共享 Store 的组件，定义 Core 与框架适配层之间的行为和验收要求。当前 Core 源码提供 DOM 工具。采用 Store 的组件各自提供实例实现，并用契约测试辅助函数检查通用约束。包的分工和框架接入策略见 [DEC-0001](../decisions/0001-headless-core-and-single-source-styles.md)、[DEC-0003](../decisions/0003-native-react-concurrent-and-angular-zoneless-apf.md)。

## 包入口

`@opentiny/tiny-robot-core` 根入口只导出与平台无关的 API，其依赖链不得包含 Core DOM 模块或 `@floating-ui/dom`。适配层通过 `@opentiny/tiny-robot-core/dom` 使用公开的共享 DOM 工具。

## Store 状态与订阅

- **快照**。快照所表示的状态保持原值时，`getSnapshot()` 须返回同一引用。提供 `getInternalSnapshot()` 时同样保持其引用稳定。快照所表示的状态发生变化时发布新快照，历史快照及其已发布的嵌套数据保持不可变。
- **命令与受控值**。状态由组件声明的领域命令和配置同步更新。应用持有的受控值以已生效的外部输入为准。应用拒绝修改请求时，公开快照和派生快照继续反映该值，内部快照保持稳定。适配层暂存的输入草稿由组件契约另行说明，包括界面展示和下一次动作取值。
- **订阅**。同一监听函数重复订阅，在一次状态变更中只通知一次。重复调用取消函数必须安全，监听函数可以在回调中解除订阅。现有契约辅助函数分别检查去重和取消。只取消重复订阅中的一个句柄属于额外场景，依赖这一行为的组件须声明预期并验收。

组件同时提供快照订阅与语义事件时，须说明状态更新与事件交付的先后。若回调允许再次调用命令，写清调用方在回调中和命令返回后能读到的状态，以及后续事件怎样交付。配置同步的粒度、异常处理和销毁后的可用操作按组件契约定义。

## 适配与 DOM 资源

适配层连接框架的输入、事件和生命周期。需要在元素可用后执行的焦点、布局测量或浮层定位由适配层协调，并通过相关 DOM 工具完成。

Vue 适配层按组件实例创建自有 Store，按组件 Spec 同步外部输入，在卸载时解除该实例建立的订阅并释放它持有的 DOM 资源。迁移既有组件时，保留公开 props、事件、插槽、实例方法、组件别名、类型及辅助函数导出。

根据 [DEC-0003](../decisions/0003-native-react-concurrent-and-angular-zoneless-apf.md#decision)，接入 React 的 Store 须提供以下三个接口：

- `getInternalSnapshot()` 供 `useSyncExternalStore` 在订阅 Store 时读取内部快照。
- `deriveSnapshot(latestConfig)` 在渲染时根据最新配置计算快照，计算期间保持 Store 状态不变。
- `syncConfig(latestConfig, { silentConfigOnly: true })` 在框架提交后静默同步最新配置。受控值变化后，`getSnapshot()` 读取新值。此同步不触发订阅通知。

通用 Store 契约辅助函数按存在的接口和配置的场景执行检查。React 适配测试须验证这三个接口在渲染与提交阶段的协作。

Angular 适配层按实例持有 Store，并在 Zoneless 环境验收。

组件 Spec 须标明资源的创建者、释放时机与失效条件。组件接入外部持有的实例时，明确实例所有者与各订阅方的解绑责任。以 [浮层控制器](../../packages/core/src/dom/floating.ts)为例，调用方调用返回的清理函数解除监听和自动定位，控制器会丢弃清理后返回的定位结果。

## 验收依据

| 验收对象                      | 上游证据与用法                                                                                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store 快照、订阅、受控拒绝    | 复用 [Store 契约辅助函数](../../packages/core/tests/helpers/storeContract.ts)。[参考 Store 和反例](../../packages/core/tests/store-contract.test.ts)验证该辅助函数的覆盖范围。组件特有的事件顺序与重入行为由组件测试验收。                                 |
| DOM 资源与框架行为            | [Core DOM 测试](../../packages/core/tests/dom.test.ts)覆盖浮层清理幂等、观察器和焦点边界。组件的真实挂载、交互与卸载按 [DEC-0004](../decisions/0004-layered-cross-framework-testing-and-public-entry-guards.md)验收。                                      |
| 无 DOM 导入、服务端渲染和水合 | 分别记录验证环境与覆盖范围。[Tarball 检查](../../scripts/verify-multi-framework-tarballs.mjs)验证 Core 根入口在无 DOM 环境下独立加载，检查根入口与 `/dom` 的运行时导出名是否重叠，并验证 React SVG 的服务端渲染。组件级 SSR 或水合需要对应组件的测试结果。 |
