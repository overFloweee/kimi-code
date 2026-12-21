---
name: write-pr
description: 在 kimi-code 仓库创建或更新 PR 时使用：站在用户与产品的黑盒视角写出简明易扫读的中文 PR 描述，附上产品可见改动的真实截图或录屏，并重点标注产品行为变更及 pi-tui、kap-server 等包级公开 API 接缝变化。
---

# 写 PR 描述

为当前分支创建或更新 PR。核心原则是**聚焦用户与产品视角的黑盒行为，省去白盒代码实现流水账**，控制篇幅密度，让审阅者打开页面一眼就能看清改完后产品长什么样、对用户有什么变化、包级公开 API 有没有动。

## 工作流

1. 读取模板 `.github/pull_request_template.md`。

2. 推送前做代码与重复度检查（仅修改已有 PR 描述文字时直接跳到第 3 步）：
   - 已有开放 PR 时，用 `gh pr view --json url,number,title,state,baseRefName,baseRefOid` 获取 `baseRefOid` 作为 `<base-sha>`（本地缺少该提交时先从远端拉取）；新建 PR 时先 `git fetch <目标远端> refs/heads/<目标分支>`，取 `git rev-parse FETCH_HEAD` 作为 `<base-sha>`。
   - 检查 `git diff <base-sha>...HEAD` 与 `git status --short`。若新增或改写了仓库可能已有的能力，或引入新第三方依赖，先核对现有实现与复用成本；确实发现重复时向用户说明取舍并等待决定。
   - 每次推送前运行 `pnpm run check:duplication <base-sha>`（工作区含其他未提交改动时在干净 worktree 中运行）。若报出新增重复，读取 `.tmp/jscpd/jscpd-report.json` 中的 `isNew` 条目向用户汇报并等待决定。
   - 检查通过后推送分支。需要先拿到 PR 编号来上传图片时，可先创建正式 PR，随后上传素材并更新正文。

3. 收集黑盒上下文与视觉素材：
   - 阅读关联 issue 与完整 diff（`git diff <base-sha>...HEAD`）及必要的调用边界，理清本次改动对最终用户或下游包调用方带来了什么可观测变化。
   - 只要用户能看到的界面、交互或输出发生了变化，先按下方“产品可见变更的截图与录屏”准备真实视觉素材。

4. 按模板各节撰写精炼描述：
   - **语言与格式约定**：PR 标题保持英文 Conventional Commit（`type(scope): subject`），changeset 保持英文（见 [gen-changesets](../gen-changesets/SKILL.md)），正文节标题沿用中文模板原文，正文使用简洁直白的中文短句与列表。**不适用的可选章节直接整节删掉，不留空节或满篇 `N/A`**。
   - **截图与录屏**：凡有产品可见行为变化（含 TUI、桌面端、Web、VS Code 插件与命令行可见输出）必留，放在全文最前面；纯内部重构直接删掉本节。
   - **背景与目标**：2 到 3 句话从用户或产品视角讲清解决了什么问题、现在能做到什么。有关联 issue 写 `Resolve #<编号>`；缺陷修复顺带用一两句话点明根因（机制涉及复杂跨组件时序时可配一张简短 Mermaid 图，否则一句话说清即可）。
   - **产品行为变更**：独立成节，专门回答黑盒层面的变化。用简短要点列出每一项用户或外部调用方可感知的行为差异（改动前是什么表现、改动后是什么表现、影响哪类客户端或配置人群，见 `contributing/skills/review-pr/surfaces.md`）。若移除了既有行为或翻转了默认值，写明是否有配置或环境变量可回退，同步写入 changeset，无退路时在 PR 中提请维护者拍板。改了提示词（system prompt、工具描述）导致模型外显行为约束改变时同样按黑盒行为列出。纯内部重构且无任何可观测行为变化时删掉本节，并在“背景与目标”末尾写明外部可观测行为不变。
   - **公开 API 变更**：只关注包级别的公开 API 接缝，重点是 `pi-tui` 与 `kap-server` 的公开导出符号、组件属性、事件或服务端接口协议。用几行列表或简短类型签名块写清新增、调整或废弃的接口与兼容性；未触及包级公开 API 时直接删掉本节。
   - **核心设计**：可选。绝大多数单点修复与常规功能无需此节，直接删掉。只有当跨模块架构较复杂、审阅者单看黑盒行为还不足以把握全局结构时，放一张聚焦模块职责与数据流的简明 Mermaid 图，配两三句话交代关键设计取舍（只写审阅者真会追问的被弃方案），不贴伪代码 diff、调用树或文件修改清单。
   - **检查清单**：核对并勾选所有完成项。

5. 上传图片并发布描述：
   - 先将图片上传至 `pr-assets` 分支并替换为带提交 `<sha>` 的真实图片链接。
   - 将正文写入临时文件，通过 `gh pr create --body-file <path>` 或 `gh pr edit <number> --body-file <path>` 发布（一律不加 `--draft`）。
   - 打开或核查渲染结果（确认图片与 Mermaid 图表正常显示），在回复中附上 PR 链接。

## 产品可见变更的截图与录屏

只要产品外显行为变了，就让审阅者第一眼看到真实画面，不靠大段文字脑补。覆盖范围包括 TUI（`apps/kimi-code/src/tui`、`packages/pi-tui`）、桌面端与 Web（`apps/desktop`、`apps/vis/web`、`web-dist`）、VS Code 插件（`apps/vscode/webview-ui`）以及命令行可见文本输出。

形式要求：

- **TUI 与图形界面统一使用真实视觉图像**：无论是图形界面还是 TUI 改动，均提供真实运行下的截图、GIF 或录屏（TUI 需截取真实终端渲染画面或录制动态操作，不拿纯文本 `text` 代码块充当截图）。
- **静态对比与动态交互**：颜色、排版、提示文案与静态布局用高清截图；按键响应、滚动、展开折叠、流式输出与过渡反馈用几秒钟的精简 GIF 或短录屏（体积控制在几 MB 以内）。
- **可选重点标注**：画面信息较多或改动集中在局部细节时，可在截图上加醒目的边框、箭头或简短文字标注，引导审阅者一眼定位变化位置。
- **排版方式**：修改既有界面时优先用两列表格并排展示“改动前 / 改动后”；全新界面只放改动后效果。每组画面上方配一句话点明看点。素材暂存在 `.tmp/pr-media/`，不提交进业务代码分支。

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

在 PR 描述中按提交 `<sha>` 固定引用：

`![说明](https://github.com/MoonshotAI/kimi-code/blob/<sha>/<number>/<file>?raw=true)`

注意事项：

- 链接固定使用上面输出的提交 `<sha>` 而非分支名，避免后续更新同名文件覆盖历史记录；不要对 `pr-assets` 执行强制推送或删除分支。
- 本仓库公开，上传即公开发布。上传前逐张核查脱敏：使用中性工作区与示例数据，画面中不得出现本机用户名路径、API 密钥、真实私人会话内容、内部域名或未公开的模型名称。
