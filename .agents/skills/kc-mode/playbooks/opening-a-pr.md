### 发起 PR

在其它执行手册收尾时调用。

基于主干切出独立的 Git worktree 工作，不混入无关改动。用 rebase 整理成小而可独立合入的 commit。提交前对 diff 运行 `/deslop`。

按仓库根目录下的 `contributing/skills/write-pr/SKILL.md` 检查待提交改动、准备视觉证据并撰写 PR 标题与正文描述。

后续改动按基准分支叠成 PR 栈。PR 一律以正式状态创建（不设为草稿），使用不带 `--draft` 的 `gh pr create`，或在 Origin CLI 可解析仓库时用 `origin pr create --status open`。发起 PR 不会启动 PR 跟进维护（`babysit`）。
