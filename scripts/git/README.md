# 同步外网提交到内网 develop

在内网仓库使用 `tool/git-sync` 分支的 `sync-develop.sh`。脚本需要 Bash、Git、awk 和常用系统命令。内网远端名为 `origin`，外网远端名为 `gh`。同步前请确认工作区干净。若脚本存放在仓库外，请将示例中的脚本路径换成绝对路径。

## 按顺序同步

在交互式终端中运行以下命令。示例从外网 #593 之后开始，同步到 `gh/sync/2026-12-31`。

```bash
bash scripts/git/sync-develop.sh 0d5409f088734b1a754b9c154285e2d8a8345ffd 2026-12-31
```

第一个参数填写上次同步截止位置对应的**外网源提交 SHA**。该提交必须是本次同步分支的祖先，且不参与回放。内网 cherry-pick 产生的 SHA 通常不同。第二个参数指定同步分支日期，省略时使用本地当天日期。

脚本先拉取 `origin/develop` 和 `gh/sync/2026-12-31`，显示两端的提交 SHA 和按回放顺序排列的提交清单。核对后输入 `PICK`，脚本才会从内网 develop 创建 `develop-sync-20261231` 并逐笔 cherry-pick。输入其他内容会取消。脚本不会推送或合入分支。

如果遇到冲突，解决后用 `git add` 标记已解决的文件，再运行 `git cherry-pick --continue`。处理完所有提交后，单独执行下方校验。直接重跑同步命令会因为目标分支已存在而停止。

## 单独校验已提交的文件

正常同步会自动校验。手动完成回放或校验中断后，在要检查的分支上运行以下命令。

```bash
bash scripts/git/sync-develop.sh --verify-only 0d5409f088734b1a754b9c154285e2d8a8345ffd 2026-12-31
```

`--verify-only` 使用当前 `HEAD` 和本地已有的 `gh/sync/2026-12-31` 进行校验，不包括未提交的改动。它不会拉取、切换分支或回放提交。请核对输出的外网 SHA 与同步时记录的截止 SHA 一致。如果本地缺少该引用，可先运行 `git fetch gh refs/heads/sync/2026-12-31:refs/remotes/gh/sync/2026-12-31`。

校验覆盖外网终点的所有文件，比较路径、文件模式、对象类型和内容，并检查外网起点存在、终点已删除的路径。内网独有文件可以保留。出现以下差异或无法读取文件树时，脚本以非零状态退出。

| 输出 | 含义 |
| --- | --- |
| `missing` | 内网缺少外网终点的文件 |
| `content-or-mode mismatch` | 同一路径的内容、类型或文件模式不同 |
| `should-be-absent` | 外网已删除的文件仍在内网 |

输出 `External-managed paths match the source tip.` 且退出状态为 0 表示校验通过。
