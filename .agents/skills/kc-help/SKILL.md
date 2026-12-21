---
name: kc-help
description: 引导用户完成本地个人配置、使用 /kc-mode 工作流，以及为具体任务挑选合适的技能、执行手册或工程原则。输入 /kc-help 并附上问题即可调用。
disable-model-invocation: true
---

# Kimi Code 工程技能栈帮助指南

回答用户关于本仓库工程技能栈的提问，给出一段可直接复制发送的提示词，并指明对应的技能或内置参考指南文件。面对咨询类问题时，不要直接动手改业务代码。用户问的是用法，真正跑一次完整工作流会消耗不少上下文与计算资源，应当把提示词交给用户自己决定是否发送。

直接要求干活的消息（例如“用严谨模式修好这个 bug”）不属于咨询问题。此时应直接读取 [`kc-mode`](../kc-mode/SKILL.md) 并按其规范执行任务。

引用任何目标技能或指南文件前必须先实际读取它；一旦本索引与目标文件内容有出入，一律以目标文件为准。

## 内置完整使用指南（按需查阅）

`references/guide/` 目录下内聚了整套工作流的 10 篇分主题实战指南与提示词规范：

- [使用指南总览](references/guide/README.md)
- [01 - 初始化与本地模型配置](references/guide/01-setup.md)
- [02 - 通过 `/kc-mode` 路由任务](references/guide/02-kc-mode.md)
- [03 - 动手前先吃透代码](references/guide/03-understand.md)
- [04 - 写代码前先敲定设计](references/guide/04-design.md)
- [05 - 实现改动与清理 Diff](references/guide/05-build-and-clean.md)
- [06 - 实测验证、开 PR 与跟进维护](references/guide/06-verify-and-ship.md)
- [07 - 离开托管与长程自主运行](references/guide/07-overnight.md)
- [08 - 用 24 条工程原则名称精准纠偏](references/guide/08-principles.md)
- [09 - 持续改进技能与仓库防错环境](references/guide/09-make-it-yours.md)
- [10 - 常用提示词配方与常见误区](references/guide/10-recipes-and-pitfalls.md)
- 互动网页课堂：[kc-stack 5 分钟互动教程（浏览器打开即用）](references/kc-stack-tutorial.html)
- 速查卡片：[如何组织提示词](references/prompting.md)、[可直接复用的提示词模板](references/recipes.md)

## 弄清用户的真实诉求

结合当前消息与对话上下文推断用户诉求。如果问题已经点明具体场景（如“哪个技能用来对代码挑刺？”），直接读取对应技能或指南章节作答。如果诉求仍不明确，先请用户从以下方向中选择，选定后只回答所选部分：

- 完成本地模型配置
- 使用 `/kc-mode` 开始一项任务
- 为具体场景挑选技能
- 安排长程或过夜自主运行
- 排查跑偏或异常的运行

检查会影响回答内容的本地环境状态，且仅在确实影响答案时才提及：

- 不存在 `.agents/kc-mode.local.md` 说明用户尚未配置本地个人偏好，此时所有角色默认沿用主会话的原生子代理。
- 当用户询问如何实测验证界面或命令行为时，CLI 与 TUI 改动指引使用 [`/control-cli`](../control-cli/SKILL.md)，桌面端与 Web 界面指引使用 [`/control-ui`](../control-ui/SKILL.md)；若某个新子项目缺少专属功能地图与启动说明，可提示运行 [`/create-verification-skill`](../create-verification-skill/SKILL.md)。

## 完成初始化配置

1. 本套技能随仓库存放在 `.agents/skills/` 目录下，支持通用 Agent Skills 规范的代理工具（Kimi Code 桌面端与 CLI、`agy`、Codex 等）会自动发现，且全部设置了 `disable-model-invocation: true`，平时零默认上下文开销。
2. 按需运行 [`/setup-kc-mode`](../setup-kc-mode/SKILL.md)（或直接把 `.agents/kc-mode.example.md` 复制为 `.agents/kc-mode.local.md`），用自然语言配置你本机偏好的多模型家族调度方式、个人授权门禁与内部审查约定。详见[初始化指南](references/guide/01-setup.md)。
3. 使用 `/kc-mode` 启动一项真实任务，写明目标以及可明确判定通过或失败的验收检查项。可主动提议参照 [`references/prompting.md`](references/prompting.md) 帮用户润色提示词。

## 用 `/kc-mode` 开始一项任务

`/kc-mode` 会将任务匹配到对应的执行手册，把步骤复制到待办清单中，并按步骤需要自动调度配套技能。一条好的提示词只需写明目标与验收标准，不必手动罗列要调用的技能，因为手写的调用顺序往往会漏掉或打乱执行手册原本安排好的关键步骤。详见[任务路由指南](references/guide/02-kc-mode.md)与 [`references/prompting.md`](references/prompting.md)。

在新开启的会话或切换到一项全新任务时，在消息开头显式加上 `/kc-mode`（对话中途切换无关话题时，开头写明“新任务”即可重新匹配执行手册）。

## 挑选合适的技能

默认答案始终是 `/kc-mode`，它在执行过程中会按需自动调用绝大多数配套技能。只有当用户想要的深度或范围比标准执行手册更重或更轻时，才直接推荐单项技能。推荐某个技能前先实际读取该技能文件，并给出一条示例提示词。

| 用户的需求 | 对应技能 |
| --- | --- |
| 以严谨工程标准完成任何非琐碎的研发任务 | [`/kc-mode`](../kc-mode/SKILL.md) |
| 在动手之前先确认代理真正理解了目标与问题本质 | [`/in-your-own-words`](../in-your-own-words/SKILL.md) |
| 围绕计划或想法接受逐轮深度追问直至达成共识，并同步校准项目 DDD 通用语言词汇表（`GLOSSARY.md`） | [`/grill-with-docs`](../grill-with-docs/SKILL.md) |
| 发送提示词前把它改写得更深入扎实（不扩大范围），只返回改写后的提示词 | [`/sharpen`](../sharpen/SKILL.md) |
| 了解自己所做之物在专业领域的准确术语与成熟先例，并用准确术语重写需求 | [`/reframe`](../reframe/SKILL.md) |
| 摸清现有代码如何运作，或新代码应当放在哪个包、哪一层 | [`/how`](../how/SKILL.md) |
| 查明代码当初为何写成这样，或某个阈值数字的历史由来 | [`/why`](../why/SKILL.md) |
| 用完全不带行话的大白话把上一条技术回复重新讲明白 | [`/bro`](../bro/SKILL.md) |
| 用大白话加简明图示快速同步自上次发言以来的进展，并列出待拍板事项 | [`/ketchup`](../ketchup/SKILL.md) |
| 像 `/ketchup` 一样同步进展，但生成一段带底部字幕的幻灯片短视频并附上待拍板项 | [`/ketchup-video`](../ketchup-video/SKILL.md) |
| 查明一小段 diff 在改动范围之外可能波及哪些调用方，并通过运行真实代码加以证实 | [`/blast-radius`](../blast-radius/SKILL.md) |
| 在编写跨函数或跨模块代码前，先敲定核心数据结构、类型签名与模块边界 | [`/architect`](../architect/SKILL.md) |
| 让多个独立子代理在隔离工作树中对同一任务各自实现，再交叉评审并融合最佳方案 | [`/arena`](../arena/SKILL.md) |
| 让多个挑刺子代理在隔离工作树中写复现脚本设法攻破方案或 diff，只保留实测证实的真漏洞 | [`/interrogate`](../interrogate/SKILL.md) |
| 在 TypeScript 开发中应用类型安全、判别联合类型与系统边界解析规范 | [`/typescript-best-practices`](../typescript-best-practices/SKILL.md) |
| 提交代码前清除分支 diff 中引入的 AI 冗余判空、多余异常捕获与啰嗦写法 | [`/deslop`](../deslop/SKILL.md) |
| 发起评审前交由独立的注释狂魔子代理清理无用注释与临时变通代码 | [`/no-comments`](../no-comments/SKILL.md) |
| 清除聊天回复、设计文档与 PR 描述中的 AI 套话腔调 | [`/unslop`](../unslop/SKILL.md) |
| 按工程写作标准撰写 RFC、README、设计文档、PR 描述或提交信息 | [`/technical-writing`](../technical-writing/SKILL.md) |
| 构建或复用本地 PTY / `tmux` 脚本驱动、验收并剖析交互式 CLI 与 TUI 应用 | [`/control-cli`](../control-cli/SKILL.md) |
| 构建或复用本地浏览器 / CDP 脚本驱动、截图验证并剖析 Web 与 Electron 桌面端界面 | [`/control-ui`](../control-ui/SKILL.md) |
| 为缺少自动化驱动手段的项目生成带功能地图的本地验证技能 | [`/create-verification-skill`](../create-verification-skill/SKILL.md) |
| 巡检并更新已有的项目验证技能与功能地图，确保与最新代码一致 | [`/maintain-verification-skill`](../maintain-verification-skill/SKILL.md) |
| 在采信或汇报性能数据前，核验限制瓶颈、实验公平性、缓存干扰与波动区间 | [`/benchmark-checklist`](../benchmark-checklist/SKILL.md) |
| 执行没有现成手册可套用的大规模跨模块改造，或设计长程无人值守方案 | [`/figure-it-out`](../figure-it-out/SKILL.md) |
| 在长耗时运行期间持续维护 TSV 决策轨迹日志并做跨模型审查，供事后快速审计 | [`/show-me-your-work`](../show-me-your-work/SKILL.md) |
| 配置本机多模型家族子代理调度、个人授权门禁与内部约定（写入 `.agents/kc-mode.local.md`） | [`/setup-kc-mode`](../setup-kc-mode/SKILL.md) |
| 从当前会话中提炼长期有效的经验教训，经用户批准后更新对应技能 | [`/reflect`](../reflect/SKILL.md) |
| 排查代理在当前仓库反复犯的同类错误，通过架构、类型或 lint 检查从根源封堵 | [`/correct`](../correct/SKILL.md) |
| 了解整套技能栈的用法、查阅内置指南与获取提示词示例 | `/kc-help` |

如果同级目录下新增了上表未收录的技能目录，直接读取它的 frontmatter 并按 `description` 路由。仓库 `contributing/skills/` 下还提供了撰写变更记录（`gen-changesets`）、撰写 PR 描述（`write-pr`）、TUI 开发规范（`write-tui`）等仓库贡献配套技能。

易混淆技能辨析：

- `/how` 解释代码现在怎么运作；`/why` 考证当初为什么要这样写；嫌技术解释太绕时接一句 `/bro` 即可换成纯大白话。
- `/deslop` 清理代码结构里的冗余防御与注水写法；`/no-comments` 派独立子代理猎杀无用注释并根治变通代码；`/unslop` 清理自然语言文稿里的 AI 套话。
- `/arena` 让多个候选子代理同题构建并融合最佳方案；`/interrogate` 派红队挑刺子代理写复现脚本设法把现有方案或 diff 搞崩。
- `/interrogate` 聚焦攻破本次改动本身；`/blast-radius` 排查 diff 范围之外可能受波及的上下游调用方，并运行代码证实安全前提。
- `/control-cli` 与 `/control-ui` 提供驱动终端与图形界面的通用测试手法；`/create-verification-skill` 生成绑定具体项目启动命令与业务功能地图的专属 `verify-*` 技能。
- `/ketchup` 汇总当前会话自你上次发言以来的进展与待拍板项；跨会话接手某个未完成分支或交接笔记，使用接手未完成会话（`session-pickup`）执行手册。
- `/reflect` 从单次会话提炼对技能文档的改进；`/correct` 针对反复重演的错误直接改造仓库架构、类型或 lint 规则。

## 执行手册与工程原则

执行手册是内置在 `/kc-mode` 里的 14 份分步操作清单，不是独立技能，没有单独的斜杠命令。在 `/kc-mode` 下直接描述任务会自动匹配执行手册，也可以用自然语言直接点名：

- “跟进维护这个 PR”或“查看 PR 123 的状态” → PR 跟进维护（`babysit`），推进到可合并状态后停下等待人工合入。
- “接手这个分支” → 接手未完成会话（`session-pickup`）。
- “安全暂停并写交接记录” → 安全暂停（`pause-safely`）。
- “按计划全自动构建这组 PR 栈，但不要合并” → 全自动构建 PR 栈（`autopilot-stack`）。
- “把启动耗时从基线持续压到目标值以内” → 指标迭代优化（`hillclimb`）。

24 条 `principle-*` 工程原则的完整速览与纠偏示范见[工程原则指南](references/guide/08-principles.md)，常见误区与排障表见[配方与误区指南](references/guide/10-recipes-and-pitfalls.md)。

## 回复格式要求

开门见山先给答案。代码块中最多只给一条最贴切的示例提示词（优先根据 [`references/recipes.md`](references/recipes.md) 改写），随后指明对应的技能或 `references/guide/` 章节。除非用户明确要求查看完整全景导航，否则保持简短精炼。
