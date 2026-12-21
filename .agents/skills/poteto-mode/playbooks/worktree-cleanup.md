### Worktree 与模拟器清理

1. 快照与审计。先记录 `df -h /`，再运行 `scripts/worktree-audit.sh [-b <pr-base-ref>] [repo-path]`（遵循**把工作做成工具** `principle-build-the-lever`）。不传 `-b` 时默认对照 `origin/HEAD` 检查 `MERGED` 状态，PR 合向其它分支时需传 `-b origin/<branch>`。路径一律从 `git worktree list` 读取而不靠手敲，因为手写 `myrepo-worktrees/x` 会漏掉 `.cursor/worktrees/myrepo/x`（遵循**把经验固化到工具与检查中** `principle-encode-lessons-in-structure`）。脚本按体积、时长、合并状态、未提交修改、PR 状态及最近触碰的会话对每个 worktree 分类并给出建议分组。会话记录扫描较慢，放到后台运行。
2. 分组只是建议，不是删除许可。置顶与活跃会话才是真实依据（遵循**用真实运行结果说话** `principle-prove-it-works`）。从用户或侧边栏拿到这份集合，逐一核对候选项。审计脚本曾把用户置顶会话关联的 worktree 标成 `safe`，冲突时以置顶集合为准。
3. 删除前核实用途。对每条 `verify-recent-chat` 记录及任何存疑项，并行派子代理读会话记录，确认会话是否置顶或仍在进行、触碰了哪些 worktree（会话记录体量大，遵循**保护上下文窗口** `principle-guard-the-context-window`）。置顶会话会通过后台子代理在同级 worktree 派生出 `arena` 与复现目录，哪怕名字没进侧边栏也仍在使用中。按子代理调度章节为每个子代理匹配推理等级。
4. 遇到不可逆丢失风险时暂停。`wip:N` 表示 N 处已跟踪的未提交修改；先展示 diff 请用户拍板，因为干净 worktree 删了还能从分支恢复，未提交修改删了就彻底没了。`scratch:N` 是未跟踪临时文件，可安全清理但要列出文件名。按自主权边界规则，干净、已合并且未占用的直接清理；有 `wip` 或仍在占用的暂停确认。
5. 清理已确认集合。逐个路径执行 `git worktree remove --force <path>`。若因残留忽略的构建产物导致目录未删净，先 `rm -rf` 再跑 `git worktree prune`。分支引用仍在，不会丢 commit。最后用 `df -h /` 与列表复核。
6. 模拟器与其它空间回收。模拟器通常是第二大可回收项。依次可执行 `xcrun simctl --set testing delete all`（`XCTestDevices` 克隆）、`xcrun simctl delete unavailable`，以及 `xcrun simctl runtime list` 后用 `runtime delete <id>` 删旧运行时。还需空间时再查 Xcode 的 `DerivedData` 与 `iOS DeviceSupport`、`~/Library/Application Support/Cursor`（`state.vscdb.backup` 及 `snapshots/roots/<root>` 下以打开过的工作区目录命名且膨胀的 `<root>`）、包缓存（`pnpm`、`uv`、`brew`、`yarn`）。只清理用户未要求保留的缓存。

这是唯一会删除用户状态、且无代码审阅帮忙拦截失误的执行手册，上面的每道检查项本身就是审阅。

**回复内容：** 清理前后 `df -h /` 与回收空间、已清理的 worktree，以及每个保留项的一行原因（被哪个会话占用，或有未提交修改）。
