### 发起 PR

在其它执行手册收尾时调用。

基于主干切出独立的 Git worktree 工作，不混入无关改动。用 rebase 整理成小而可独立合入的 commit。提交前对 diff 运行 `cursor-team-kit` 的 `/deslop`。

标题格式为 `type(scope): subject`，若改动集中在具体符号上则直接写出符号名。正文写成 40 行以内的一分钟简报，按顺序包含 `## Why`、`## What changed`、`## Scope`、`## Tradeoffs`（仅列出审阅者否则会追问的被弃方案）、`## Blast Radius`、`## Verification`，空节直接省略。

后续改动按基准分支叠成 PR 栈。PR 一律以正式状态创建，优先用运行环境的 PR 工具并传 `draft: false`；没有时用不带 `--draft` 的 `gh pr create`，或在 Origin CLI 可解析仓库时用 `origin pr create --status open`。发起 PR 不会启动 PR 跟进维护（`babysit`）。
