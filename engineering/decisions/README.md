# 工程决策记录（Decisions）

本目录记录 TinyRobot 中具有长期影响的关键架构与工程决策，保留“为什么选择当前方案、为何拒绝其他方案”的上下文，避免后续重复讨论或误改反直觉设计。

## 决策索引

| ID       | 标题                                                                                                                                         | 状态     | 范围                                                | 日期       | 替代关系 |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------- | ---------- | -------- |
| DEC-0001 | [采用框架无关 Headless Core 与单一 Styles 信源支撑多框架组件](./0001-headless-core-and-single-source-styles.md)                              | Accepted | core, styles, components, react, angular            | 2026-11-18 | —        |
| DEC-0002 | [React/Angular 产物严格零 Vue 依赖，SVGs 通过多目标子路径与品牌描述符隔离](./0002-zero-vue-isolation-and-multi-target-svgs.md)               | Accepted | svgs, react, angular, core, styles                  | 2026-12-05 | —        |
| DEC-0003 | [React 适配层采用并发安全桥接，Angular 适配层采用 Signals + Zoneless + APF 路线](./0003-native-react-concurrent-and-angular-zoneless-apf.md) | Accepted | react, angular                                      | 2026-12-05 | —        |
| DEC-0004 | [建立 L1–L5 跨框架测试分层，强制黑盒契约与公开包入口验证](./0004-layered-cross-framework-testing-and-public-entry-guards.md)                 | Accepted | core, styles, components, react, angular, test      | 2026-12-07 | —        |
| DEC-0005 | [通过同源独立页面提供文档示例预览](./0005-standalone-demo-preview-pages.md)                                                                  | Proposed | docs, vitepress-plugin-multi-framework-demo         | 2026-12-18 | —        |
| DEC-0006 | [移除临时兼容组件 SenderCompat 并将其移出 Vue 迁移基线](./0006-remove-sender-compat-from-vue-baseline.md)                                    | Accepted | components, test                                    | 2026-12-18 | —        |
| DEC-0007 | [视觉基线计入抗锯齿像素并固定 TinyVue 版本](./0007-strict-visual-baselines.md)                                                               | Proposed | test, components, docs                              | 2026-12-24 | —        |
| DEC-0008 | [采用 Core 无框架 i18n 内核、分包聚合语言包与只读 ConfigProvider 契约](./0008-multi-framework-and-vanilla-i18n-architecture.md)              | Accepted | core, components, react, angular, chat, kit, styles | 2026-12-27 | —        |

> 新增决策或变更状态时，请同步更新上表。索引表中的“日期”列必须与对应 ADR 的 YAML `date` 一致（统一记录决策确立/拍板日期）；“替代关系”列在发生替代时双向填写（旧行填 `被 DEC-XXXX 替代`，新行填 `替代 DEC-YYYY`，链式替代同时保留两者如 `替代 DEC-0001 / 被 DEC-0003 替代`，无替代关系填 `—`）。默认优先阅读与当前改动范围相关且状态为 `Accepted` 的决策。

## 何时必须写 Decision（准入规则）

### 必须记录（满足任一条即应新增或更新）

1. **高迁移成本或难以逆转**：涉及多个包、核心架构分层、包依赖边界、构建产物形态或运行环境支持范围（例如零框架依赖边界、跨框架产物隔离策略）。
2. **存在明确方案权衡**：有 2 个及以上合理替代方案，最终选择其一，需要保留否决其他方案的理由。
3. **反直觉约束（核心判据）**：为兼容性、安全性或框架特性保留的设计——如果半年后不了解背景的优秀工程师或 AI 看到代码后，很可能“顺手重构”并引发回归，就必须记录。
4. **公开契约或 Breaking Change**：影响外部消费端使用方式、版本兼容承诺或弃用路径的关键决定。

### 不要写 Decision（留在 PR 描述、Issue 或代码注释即可）

- 常规 Bug 修复、局部实现细节、内部代码重构或局部性能优化；
- 文案修改、样式微调、单组件常规迭代；
- 尚未达成共识的发散讨论（先在 Issue / PR 中讨论，拍板后再沉淀为正式决策）。

## 文件命名与格式规范

- **命名格式**：`NNNN-kebab-case-title.md`（4 位递增编号 + 简短英文短横线名称，如 `0001-headless-core-architecture.md`）。编号单调递增，永不复用。
- **创建方式**：复制 [`_template.md`](./_template.md) 填写，正文建议控制在 **30～80 行**，以结论和要点为主，避免长篇过程叙述。
- **标题要求**：格式为 `# DEC-NNNN: <一句话明确结论>`，直接表达决定本身，不使用“关于 XX 的思考”等模糊标题。
- **必填结构**：YAML Frontmatter（`id`、`status`、`date`、`scope`、`supersedes`、`superseded_by`、`related`）及 `Context`、`Decision`、`Alternatives`、`Consequences`、`References` 5 个章节。其中 `date` 统一记录决策确立/拍板的日期（`YYYY-MM-DD`），并保持与本页索引一致。

## 生命周期规则

| 状态         | 含义                     | 维护要求                                                                                                                                      |
| ------------ | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `Proposed`   | 评审中，尚未成为正式约束 | 随 PR 讨论，合入主干前原则上应确定为 `Accepted`                                                                                               |
| `Accepted`   | 当前生效的正式决策       | 后续实现和评审需遵守                                                                                                                          |
| `Superseded` | 已被新决策替代           | 必须双向维护：旧记录填写 `superseded_by: DEC-XXXX`，新记录填写 `supersedes: [DEC-YYYY]`，并同步更新索引表相关行；**严禁删除或篡改原决策理由** |
| `Deprecated` | 因功能下线等原因不再适用 | 保留原记录并在 `Context` 或底部注明失效原因                                                                                                   |
