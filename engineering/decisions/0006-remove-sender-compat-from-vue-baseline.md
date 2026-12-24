---
id: DEC-0006
status: Accepted
date: 2026-12-18
scope: components, test
supersedes: []
superseded_by: ''
related: ['#542', '#592', '#595', '#604']
---

# DEC-0006: 移除临时兼容组件 SenderCompat 并将其移出 Vue 迁移基线

## Context

SenderCompat 是旧版 Sender API 的临时过渡组件。`@opentiny/tiny-robot@1.1.1` 的发布包仍在根入口的 JavaScript 和类型声明中导出 `SenderCompat`、`TrSenderCompat`，并包含 `dist/sender-compat/index.js`。

DEC-0001 第 4 条要求保留 Vue 迁移基线的公开契约。#592 于 2026-12-18 记录了 SenderCompat 的移除范围，P1-D 的迁移对象为新版 Sender 和七个动作组件。

## Decision

1. 在独立清理 PR 中移除 `@opentiny/tiny-robot` 根入口的 `SenderCompat`、`TrSenderCompat` 导出和相应声明、`TrSenderCompat` 的全局注册（`<tr-sender-compat>`），以及 `@opentiny/tiny-robot/dist/sender-compat/*` 下的产物和深层入口。
2. SenderCompat、SC-01 和旧入口兼容性检查退出 P1-D 验收范围。这是 DEC-0001 第 4 条仅针对该临时组件的例外，其余 Vue 公开契约继续适用。
3. Sender Vue 基线以包含 #595 和 #604 最终内容的版本为准。P1-D 保留 `Sender` / `TrSender`，以及 `ActionButton`、`SubmitButton`、`ClearButton`、`UploadButton`、`VoiceButton`、`WordCounter`、`DefaultActionButtons`。

## Alternatives

- **继续提供兼容层并纳入 P1-D 验收**：可延缓升级改动，但会把两套 Sender API 和临时组件的测试纳入长期维护范围。

## Consequences

- 使用旧入口的应用需改用新版 Sender，通过 `v-model` 绑定输入并监听 `@submit`。原集成语音和上传的调用需组合 `VoiceButton` 和 `UploadButton`。
- 首次移除版本及适用发布线待维护者确认。发布前在 #592 确认目标发布线与版本，核对该版本候选包的公开入口，并同步本记录和对应发布说明。

## References

- [DEC-0001](./0001-headless-core-and-single-source-styles.md)
- [Sender 组件文档](../../docs/src/components/sender.md#弃用说明)
- [消费端安装验证](../../scripts/test-package-install.js)
- [移除范围 #592](https://github.com/opentiny/tiny-robot/issues/592) · [迁移计划 #542](https://github.com/opentiny/tiny-robot/issues/542) · [VoiceButton 修复 #595](https://github.com/opentiny/tiny-robot/pull/595) · [清理 PR #604](https://github.com/opentiny/tiny-robot/pull/604)
