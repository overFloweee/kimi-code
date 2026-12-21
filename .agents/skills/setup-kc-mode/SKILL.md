---
name: setup-kc-mode
description: 通过交互访谈收集开发者的工作环境、负责模块、多模型家族调度方案、个人授权门禁与协作偏好，生成或更新 .agents/kc-mode.local.md。适用于 /setup-kc-mode 或调整本地个人工作流配置。
disable-model-invocation: true
---

# 初始化 kc-mode 本地个人配置

通过简明清晰的分组访谈充分收集用户的本机开发上下文，生成或更新被 Git 忽略的 `.agents/kc-mode.local.md`。未创建该文件时，`/kc-mode` 默认使用当前会话的原生子代理与通用自主权边界。

## 执行步骤

### 1. 读取已有配置与环境线索

先读取 `.agents/kc-mode.example.md` 了解参考分节；若 `.agents/kc-mode.local.md` 已存在，读取其中已有的个人约定作为起点，只更新本次希望调整的部分。自己能从本机环境直接读到的事实（如是否存在 `$KIMI_CODE_HOME/config.toml` 或默认 `~/.kimi-code/config.toml`、`tmux` 或 `herdr` 命令是否可用、当前工作树目录结构）先自行探测，提问时带着探测结果请用户确认，减少用户手打负担。

### 2. 分轮访谈收集个人上下文

不要只问一个笼统的问题就匆忙落盘，分两到三轮把真正影响日常协作的上下文问透（每题给出清晰的推荐选项或填写示例，用户表示某项无需定制时直接跳过）：

1. **主力客户端与终端工作流**
   - 平时主要使用 **Kimi Code**（桌面端或 CLI）工作，还是使用 Claude Code、`agy`、Codex 等其他客户端？
   - 日常习惯在什么终端或多任务环境里并行干活（如 `tmux`、`herdr`、客户端内置终端），创建隔离 Git `worktree` 时有没有偏好的存放目录习惯（如仓库旁边的独立目录或 `~/.herdr/worktrees/`）？
2. **日常负责的模块与验证侧重**
   - 平时在仓库里主要负责哪几块（如 CLI 与 `pi-tui`、桌面端与 Web、`agent-core-v2` 与 `kap-server`、VS Code 插件，或跨模块全栈）？
   - 改动后最常使用哪套本地启动命令、测试子集或应用驱动手段（如偏向终端交互的 `/control-cli` 还是偏向桌面与网页的 `/control-ui`）？
3. **多模型家族可用清单与角色分工**
   - **若主要使用 Kimi Code**：读取 `$KIMI_CODE_HOME/config.toml`（未设置 `KIMI_CODE_HOME` 时默认读取 `~/.kimi-code/config.toml`）中的 `[secondary_model]` 白名单，向用户确认可用模型列表（未配置 `[secondary_model]` 时不传 `model` 参数、子代理继承主会话模型；仅配置 1 个候选模型时不传 `model` 参数、子代理统一绑定到该候选模型；配置了至少 2 个候选模型时显式传入候选别名，开启 `follow_main = true` 时也可传 `inherit` 继承主模型）。确认在“日常编码与修复”“多方案发散（`arena` / `prototype`）”“跨模型家族独立评审与挑刺（`interrogate`、`arena` 裁判、`show-me-your-work`）”分别偏好使用哪个模型，以及日常更看重响应速度还是深度推理预算。同时询问是否还会搭配 `herdr` 等外部工具调用其他模型家族。
   - **若在 Kimi Code 之外工作**：用开放式问题请用户直接用自然语言说明打算如何调度不同模型家族的子代理（如通过 `herdr`、`tmux`、命令行运行器，或全程使用当前客户端原生子代理），不写入未经确认的模型名称。
4. **个人授权门禁、内部约定与协作习惯**
   - **个人授权门禁**：哪些操作希望代理先停下来等你确认（例如首次推送新分支、创建或编辑 PR、在评审串之外发 GitHub 评论、合并 PR、修改对外契约测试），哪些操作可以直接放手执行？
   - **内部审查与私有环境约定**：是否有不便提交到公开 GitHub 仓库的内部鉴权流程、测试账号或内网服务验证说明？
   - **沟通与交付偏好**：对进度同步频率、方案确认节点（例如跨模块改动动工前是否希望先跑一轮 `/grill-with-docs`）有无个人习惯？

### 3. 写入 `.agents/kc-mode.local.md` 并核实忽略状态

将收集到的上下文整理为结构清晰、自然易读的中文说明写入 `.agents/kc-mode.local.md`（未定制的可选小节直接省略，不留空模板占位符），随后运行 `git check-ignore -v .agents/kc-mode.local.md` 确认文件已被 Git 忽略、不会污染待提交工作区，并向用户简要确认已生效的核心配置摘要。
