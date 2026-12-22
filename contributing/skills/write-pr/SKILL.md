---
name: write-pr
description: 在 kimi-code 仓库创建或更新 PR 时使用：只抓顶层重点写出 30 秒可扫读完的中文 PR 简报，杜绝报菜名与行内代码框堆砌，附上 Kimi Code 产品可见改动的真实截图或录屏，并标清产品行为变更与 pi-tui、kap-server 公开 API 接缝。
---

# 写 PR 描述

PR 描述不是 `git diff` 的文字复述，而是帮审阅者在 **30 秒内抓住重点**的导读简报。审阅者自己会读代码，正文只回答三件事：为什么做、最核心的 2 到 4 项变化是什么、对 Kimi Code 用户或包级公开 API 有没有影响。

## 抓重点与版面准则

AI 写 PR 最容易犯的错是“面面俱到”，把所有改过的文件、子命令、参数和实现细节全塞进正文，结果满屏灰底代码框，毫无重点。动笔时严格按下面四条筛子做减法：

1. **抓大放小，敢于不写**。整篇正文（不含图片与检查清单）控制在 **20 行以内**。从整份 diff 中只挑出最核心的 **2 到 4 个顶层变化**；顺手修的边界、内部辅助函数、具体子命令名、配置字段、状态枚举值和测试文件明细，一律不写进正文，留给代码 diff。
2. **一行一事，同层同粒度**。每条列表控制在单行 **20 到 35 字**，直接以动词加核心对象开头，只陈述一个模块级事实。禁止在句子里套圆括号罗列子清单；一旦想加括号枚举，说明粒度太碎，直接删掉括号。
3. **克制视觉高亮，保持版面干净**。列表每条开头不加机械的“**加粗标题：**”前缀；严格限制行内反引号代码框（每条列表**最多 1 个**核心目录或包名，普通概念直接写自然中文），避免满屏碎色块与行尾跨行断框。确需展示接口签名时，单独放几行干净代码块。
4. **分清 Kimi Code 产品变更与仓库工程改动**。“截图与录屏”和“产品行为变更”**只用于 Kimi Code 产品本身**（CLI、TUI、桌面端、Web、VS Code 插件、SDK）对最终用户有感知的变化。只改仓库工程配置、`.agents/skills/`、CI、静态检查、测试或纯内部重构时，这两节直接整节删掉，不硬凑，也不填 `N/A`。

对照正反例自检：

```markdown
# 反例（报菜名、满屏代码框、括号套清单、重点淹没）
- **新增按需加载的仓库工程技能栈（`.agents/skills/`）**：包含总入口 `/kc-mode`（14 份执行手册与 24 条工程原则）、`/setup-kc-mode`（生成 `.agents/kc-mode.local.md`）、`/grill-with-docs`、`/control-cli` 及 `/kc-help`，全部启用 `disable-model-invocation: true`。

# 正例（只留顶层结论、单行清爽、十秒扫完）
- 在 `.agents/skills/` 引入按需加载的中文工程技能栈，平时不占用默认会话上下文。
```

## 工作流

1. 读取模板 `.github/pull_request_template.md`。

2. 推送前做复用与重复度检查（仅修改已有 PR 描述时直接跳到第 3 步）：
   - 已有开放 PR 时用 `gh pr view --json url,number,title,state,baseRefName,baseRefOid` 取 `baseRefOid` 作为 `<base-sha>`；新建 PR 时先 `git fetch <目标远端> refs/heads/<目标分支>`，取 `git rev-parse FETCH_HEAD` 作为 `<base-sha>`。
   - 检查 `git diff <base-sha>...HEAD`。若新增或改写了仓库可能已有的能力，或引入新第三方依赖，先核对现有实现与复用成本；发现重复时向用户说明取舍并等待决定。
   - 每次推送前运行 `pnpm run check:duplication <base-sha>`（工作区含其他未提交改动时在干净 worktree 中运行）。若报出新增重复，读取 `.tmp/jscpd/jscpd-report.json` 中的 `isNew` 条目向用户汇报并等待决定。
   - 检查通过后推送分支。

3. 按模板裁剪并撰写简报（PR 标题用英文 Conventional Commit，changeset 用英文，节标题沿用中文模板原文，**不适用的可选节整节删除**）：
   - **截图与录屏**：Kimi Code 产品界面或 CLI 可见输出有变化时必留并放在最前；无产品可见变化时删掉本节。
   - **背景与目标**：2 到 3 句平实自然的话交代真实背景与目标。关联 issue 写 `Resolve #<编号>`；缺陷修复顺带一句话点明根因。
   - **主要改动**：2 到 4 条单行短句概括本次最核心的变化。
   - **产品行为变更**：仅当 Kimi Code 产品对最终用户的外显黑盒行为改变时保留，用单行短要点写明改动前后差异、受影响场景或人群（参考 `contributing/skills/review-pr/surfaces.md`）与回退开关；移除既有行为或翻转默认值须同步写入英文 changeset（见 [gen-changesets](../gen-changesets/SKILL.md)），无退路时提请维护者拍板。无产品行为变化时删掉本节。
   - **公开 API 变更**：仅在触及包级公开 API 接缝（重点是 `pi-tui` 与 `kap-server`）时保留，用短列表或简短类型签名代码块说明变化与兼容性；未触及则删掉本节。
   - **核心设计**：默认删掉。仅当跨模块架构复杂、不看结构图难以理解整体方案时，放一张简明 Mermaid 模块图配两三句关键取舍。
   - **检查清单**：如实勾选完成项。

4. 自检并发布描述：
   - 有图片时先上传至 `pr-assets` 分支并替换为带提交 `<sha>` 的真实链接。
   - 发布前把草稿通扫一遍：删掉所有超过一行的列表项、括号子清单和多余的反引号框。
   - 通过 `gh pr create --body-file <path>` 或 `gh pr edit <number> --body-file <path>` 发布（正式状态，不加 `--draft`），在回复中附上 PR 链接。

## 产品可见变更的截图与录屏

只要 Kimi Code 产品外显行为变了，就让审阅者第一眼看到真实画面。覆盖范围包括 TUI（`apps/kimi-code/src/tui`、`packages/pi-tui`）、桌面端与 Web（`apps/desktop`、`apps/vis/web`、`web-dist`）、VS Code 插件（`apps/vscode/webview-ui`）以及 CLI 可见文本输出。

- **统一使用真实视觉图像**：TUI 与图形界面改动均提供真实运行下的截图、GIF 或录屏（TUI 截取真实终端渲染画面或录屏，不拿纯文本 `text` 代码块充当截图）。局部细节变化可在图上加边框或箭头标注。
- **并排对比**：修改既有界面时用两列表格并排展示“改动前 / 改动后”；全新界面只放改动后效果。素材暂存在 `.tmp/pr-media/`，不提交进代码分支。

上传到孤立素材分支 `pr-assets`（按 `<number>/<file>` 存放）：

```bash
url=$(git remote get-url origin)
dir=$(mktemp -d) && cd "$dir" && git init -q
git fetch -q "$url" pr-assets && git checkout -q FETCH_HEAD
mkdir -p <number> && cp "$OLDPWD"/.tmp/pr-media/<files> <number>/
git add <number> && git commit -qm "chore: add screenshots for #<number>"
git push -q "$url" HEAD:refs/heads/pr-assets || {
  git fetch -q "$url" pr-assets && git rebase -q FETCH_HEAD && git push -q "$url" HEAD:refs/heads/pr-assets
} && git rev-parse HEAD
```

引用格式：`![说明](https://github.com/MoonshotAI/kimi-code/blob/<sha>/<number>/<file>?raw=true)`（固定用提交 `<sha>`，不对 `pr-assets` 强制推送或删分支；上传前逐张核查脱敏，不得出现本机用户名路径、密钥、私人会话、内部域名或未公开模型名）。
