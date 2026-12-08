# 权威技术规格（Specs）

本目录存放**规格编写规范、通用模板**以及少数**跨包系统级规格**。

## 放置规则

| 规格类型            | 存放位置                                | 说明                                                                                                 |
| ------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 组件级 Spec         | `packages/core/src/<component>/SPEC.md` | 就近跟随 Headless Core 代码维护，使用 [`_component-spec-template.md`](./_component-spec-template.md) |
| 单包内部子系统 Spec | `packages/<pkg>/SPEC.md`（按需）        | 仅当单包存在非组件级公开契约时创建                                                                   |
| 跨包系统级 Spec     | `engineering/specs/<domain>.md`（按需） | 仅当契约跨越多个包且无单一主责包时创建（如主题 Token 协议、跨端测试 Harness 契约）                   |

> 不必预先创建空的 Spec 文件；已有 TypeScript 类型定义、JSON Schema 或契约测试能够完整表达细节时，优先引用而不是重复抄写。

## 跨包规格索引

| 领域           | 文档 | 状态 | 关联决策 |
| -------------- | ---- | ---- | -------- |
| _暂无跨包规格_ | —    | —    | —        |

## 维护红线

1. **何时必须更新**：当公开 API、用户可观察行为、DOM/ARIA 契约、受控/非受控语义、兼容性或系统不变量发生变化时，必须同步更新对应 Spec。普通内部重构、注释和格式调整无需改动。
2. **只描述当前有效行为**：不保留历史变更日志、阶段性任务列表或临时 TODO，历史版本交由 Git 维护。
3. **不重复源码实现**：类型字段细节以 `types.ts` 为权威，Spec 只定义语义、约束、状态流转与边界条件。
4. **禁止静默修改规格迁就实现**：发现代码与 Spec 不一致时，先确认预期行为；确需变更行为时，通过 PR 显式评审并同步更新测试。
5. **稳定需求 ID 按需使用**：核心验收条款或关键不变量可采用稳定编号（如 `BUBBLE-01`）方便测试引用，但不强制所有条目编号。

## 模板索引

- 组件级规格模板：[`_component-spec-template.md`](./_component-spec-template.md)

### 跨包系统级 Spec 最小结构（按需使用）

创建 `engineering/specs/<domain>.md` 时，使用以下精简结构：

```markdown
---
domain: <domain-name>
status: Active # Draft | Active | Deprecated
packages: []
decisions: []
---

# <Domain> Specification

## 1. Scope & Non-goals

## 2. Requirements & Contracts

## 3. Invariants & Compatibility

## 4. Verification & References
```
