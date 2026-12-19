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
- **派生结构共享与高频性能**。包含列表归一化、过滤、分组等 `O(N)` 派生的 Store 须采用分层缓存（复用 `packages/core/src/utils/memo.ts` 的记忆化原语），将低频大数据派生与高频局部态（如 hover 高亮、展开态、输入草稿）隔离。高频局部交互不得重跑未受影响的 `O(N)` 派生，也不得替换未变集合或子对象的引用，须保持 `Object.is` 结构共享。
- **命令与受控值**。状态由组件声明的领域命令和配置同步更新。三端受控判定统一以对应配置值 `!== undefined` 为准（Vue 适配层不得依赖 `Object.prototype.hasOwnProperty(vnode.props, ...)`，避免父组件显式透传 `undefined` 时错误锁死受控态）。应用持有的受控值以已生效的外部输入为准。应用拒绝修改请求时，公开快照和派生快照继续反映该值，内部快照保持稳定。适配层暂存的输入草稿由组件契约另行说明，包括界面展示和下一次动作取值。
- **订阅**。同一监听函数重复订阅，在一次状态变更中只通知一次。重复调用取消函数必须安全，监听函数可以在回调中解除订阅。现有契约辅助函数分别检查去重和取消。只取消重复订阅中的一个句柄属于额外场景，依赖这一行为的组件须声明预期并验收。

组件同时提供快照订阅与语义事件时，须说明状态更新与事件交付的先后。若回调允许再次调用命令，写清调用方在回调中和命令返回后能读到的状态，以及后续事件怎样交付。配置同步的粒度、异常处理和销毁后的可用操作按组件契约定义。

## 适配与 DOM 资源

适配层连接框架的输入、事件和生命周期。需要在元素可用后执行的焦点、布局测量或浮层定位由适配层协调，并通过相关 DOM 工具完成。

Vue 适配层按组件实例创建自有 Store，按组件 Spec 同步外部输入，在卸载时解除该实例建立的订阅并释放它持有的 DOM 资源。Vue 适配层禁止对列表/大数组 Props 默认开启 `{ deep: true }`，应精准追踪组件实际消费的字段或要求不可变引用；浮层挂载目标复用 `packages/components/src/shared/composables/useResolvedOverlayTarget.ts`。迁移既有组件时，保留公开 props、事件、插槽、实例方法、组件别名、类型及辅助函数导出。

根据 [DEC-0003](../decisions/0003-native-react-concurrent-and-angular-zoneless-apf.md#decision)，接入 React 的 Store 须提供以下三个接口：

- `getInternalSnapshot()` 供 `useSyncExternalStore` 在订阅 Store 时读取内部快照。
- `deriveSnapshot(latestConfig)` 在渲染时根据最新配置计算快照，计算期间保持 Store 状态不变。
- `syncConfig(latestConfig, { silentConfigOnly: true })` 在框架提交后静默同步最新配置。受控值变化后，`getSnapshot()` 读取新值。此同步不触发订阅通知。

**`silentConfigOnly` 与渲染期收敛边界**：所有因外部配置变更触发的瞬态收敛（如受控关闭或禁用时清空 `query`、`highlightedKey` 等）必须在 `deriveSnapshot(latestConfig)` 渲染期直接体现，不能仅靠提交后 `syncConfig(..., { silentConfigOnly: true })` 改写内部态来修正视图；调用 `deriveSnapshot(nextConfig)` 的结果须与 `syncConfig(nextConfig, { silentConfigOnly: true })` 之后的 `getSnapshot()` 可观察字段保持一致。适配层不得在常规 `effect` 中无条件传递 `force: true` 破坏快照 `Object.is` 稳定性。

通用 Store 契约辅助函数按存在的接口和配置的场景执行检查。React 适配测试须验证这三个接口在渲染与提交阶段的协作。

Angular 适配层按实例持有 Store，并在 Zoneless 环境验收。

组件 Spec 须标明资源的创建者、释放时机与失效条件。组件接入外部持有的实例时，明确实例所有者与各订阅方的解绑责任。以 [浮层控制器](../../packages/core/src/dom/floating.ts)为例，调用方调用返回的清理函数解除监听和自动定位，控制器会丢弃清理后返回的定位结果。浮层内焦点追踪与无定时器关闭回焦意图应复用 `@opentiny/tiny-robot-core/dom` 的 `observeFocusInside` 与 `createCloseFocusIntent`。

## 验收依据

| 验收对象                      | 上游证据与用法                                                                                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store 快照、订阅、受控拒绝、结构共享与静默同步一致性 | 复用 [Store 契约辅助函数](../../packages/core/tests/helpers/storeContract.ts)（含 `triggerLocalChange` + `readStableSlices` 结构共享校验与 `silentSyncConsistency` 派生一致性校验）。[参考 Store 和反例](../../packages/core/tests/store-contract.test.ts)验证该辅助函数的覆盖范围。组件特有的事件顺序与重入行为由组件测试验收。 |
| DOM 资源与框架行为            | [Core DOM 测试](../../packages/core/tests/dom.test.ts)覆盖浮层清理幂等、观察器、`observeFocusInside` 焦点归属与 `createCloseFocusIntent` 关闭回焦意图边界。组件的真实挂载、交互与卸载按 [DEC-0004](../decisions/0004-layered-cross-framework-testing-and-public-entry-guards.md)验收。                                      |
| 无 DOM 导入、服务端渲染、水合与纯浏览器守卫 | 分别记录验证环境与覆盖范围。[Tarball 检查](../../scripts/verify-multi-framework-tarballs.mjs)验证 Core 根入口在无 DOM 环境下独立加载，检查根入口与 `/dom` 的运行时导出名是否重叠，验证 React SVG/组件的服务端渲染，并在三态对照下校验 React 产物：开发态（`NODE_ENV=development`）正常触发重复 ID 告警，生产态（`NODE_ENV=production`）与无 `globalThis.process` 纯浏览器沙箱均不输出 `devWarnings`。组件级 SSR 或水合需要对应组件的测试结果。 |
