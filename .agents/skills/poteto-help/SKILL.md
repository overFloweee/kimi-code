---
name: poteto-help
description: 引导用户完成 pstack 初始化配置、使用 /poteto-mode，以及为具体任务挑选合适的技能、执行手册或工程原则。输入 /poteto-help 并附上问题即可调用。
disable-model-invocation: true
---

# Poteto 帮助指南

回答用户关于 pstack 的提问，给出一段可直接复制发送的提示词，并附上答案来源文件的链接。面对咨询类问题时，不要直接动手执行任务。用户问的是用法，而真正跑一次 pstack 会消耗实打实的 token，应当把提示词交给用户自己决定是否发送。

直接要求干活的消息（例如“用 pstack 修好这个 bug”）不属于咨询问题。此时应直接读取 [`poteto-mode`](../poteto-mode/SKILL.md) 并按其规范执行任务，同时顺带提醒一句开启自定义模式（`Custom Mode`）可以让该模式在后续轮次持续生效。

本文件负责将各类问题路由到承载具体细节的技能文件与指南页面。引用任何目标文件前必须先实际读取它；一旦本索引与目标文件内容有出入，一律以目标文件为准。文中的相对链接指向本地已安装的插件目录，用户未必能直接点开，因此请把对应的公开链接发给用户，即在 `https://github.com/cursor/plugins/blob/main/pstack/` 后面拼上该文件的相对路径。

## 弄清用户的真实诉求

结合当前消息与对话上下文推断用户诉求。如果问题已经点明具体场景（如“哪个技能用来审阅 PR？”），直接跳到对应章节作答。如果诉求仍不明确，先抛出一道包含以下选项的单选题，等用户选定后只回答所选部分：

- 完成初始化配置
- 用 `/poteto-mode` 开始一项任务
- 为具体场景挑选技能
- 排查跑偏或异常的运行
- 按个人习惯定制 pstack

检查会影响回答内容的本地环境状态，且仅在确实影响答案时才提及：

- 不存在 `~/.cursor/rules/pstack-models.mdc` 说明该用户尚未运行过 `/setup-pstack`，此时所有角色均使用默认模型。
- 项目中没有 `verify-*` 技能或其它应用测试脚本，意味着代理缺少以脚本方式驱动应用的手段。当用户询问如何证明改动真实可用时，提示可使用 `/create-verification-skill`。
- 项目中没有形式化验证技能，意味着除常规测试覆盖到的路径外，没有任何深层性质校验。当用户问及竞态条件、不变量或常规测试极难撞上的边界情况时，提示可使用 `/create-formal-verification-skill`；若项目中已有该技能，但受检代码在其记录的最后同步 commit 之后发生过改动，且用户提问涉及这部分代码，提示运行 `/maintain-formal-verification-skill`。

当缺少模型配置规则且这件事对当前问题有影响时，询问用户是否要先为各个角色选定模型与推理预算。当用户刚开始接触 pstack、问题涉及初始化配置或 token 成本，或者答案本身取决于实际运行哪些模型时，这项配置就会直接影响回答内容。每次对话最多询问一次。如果用户的任务诉求本身也不清楚，把两个问题合并在一起问，提供两个选项：

- 现在配置：提示用户输入 `/setup-pstack`，同时一并回答他们原本的问题。
- 稍后再配：直接回答问题，并补一句话说明在运行 `/setup-pstack` 之前所有角色均保持默认模型。

## 完成初始化配置

1. 在聊天框输入 `/add-plugin pstack` 安装，或从侧边栏的 Customize 入口安装。
2. 运行 [`/setup-pstack`](../setup-pstack/SKILL.md)。它会询问推理预算，为每个角色分配模型并写入规则文件。该规则对新开启的会话生效。随后，除非当前项目已经具备对应技能，否则它会各询问一次是否为项目生成应用验证技能与形式化验证技能。
3. 使用 `/poteto-mode` 启动一项真实任务，写明目标以及可明确判定通过或失败的验收检查项。

安装插件本身不会改变任何默认行为，直到用户主动调用某项技能为止。所有技能中只有 `/setup-pstack` 会根据用户的自然语言描述自动加载。更多细节参见 [README](../../README.md) 与[指南第 1 页](../../docs/guide/01-setup.md)。可主动提议参照 [`references/prompting.md`](references/prompting.md) 帮用户润色第一条提示词。

如果用户顾虑使用成本，直接讲清楚 token 花在哪里以及如何节省。pstack 的额外 token 主要消耗在子代理与多模型评审组上。重新运行 `/setup-pstack` 选择更小的预算或更便宜的模型即可降本。将某个角色设为 `auto` 或 `inherit-parent` 会让它直接复用主对话的模型，当主对话使用 Auto 或轻量模型时能省下不少开销。缩短评审组列表也能减少派发的子代理数量（列表里每有一项就会启动一个子代理）。把 `/poteto-mode` 留给真正需要严谨工程标准的任务。

pstack 专为 Cursor 构建，同时也可以在 Claude Code 中依次运行 `/plugin marketplace add cursor/plugins` 与 `/plugin install pstack@cursor-plugins` 完成安装。在 Claude Code 中，每条命令均带有 `pstack:` 前缀，例如 `/pstack:poteto-mode`。[Claude Code 适配说明](../../docs/harness/claude-code.md)列出了与 Cursor 名称的映射关系；遇到依赖 Bugbot 或 Automations 等 Cursor 专属能力的步骤时，会自动跳过并附上一行说明。

由于遵循通用的 Agent Skills 格式，其它工具也能读取这些技能文件。但包括 `/poteto-mode`、`/how` 与 `/teach` 在内的大多数工作流技能都会派生 Cursor 子代理（部分还按角色指定了专属模型），而且 Custom Modes 与 `/loop` 属于 Cursor 专属功能，因此在其它工具中这些环节可能无法按原样工作。

## 用 `/poteto-mode` 开始一项任务

`/poteto-mode` 会将任务匹配到对应的执行手册，把执行手册的步骤复制到待办清单中，并按步骤需要自动调度其它技能。一条好的提示词只需写明目标与验收标准，不必手动罗列要调用的技能，因为手写的调用顺序往往会漏掉或打乱执行手册原本安排好的关键步骤。帮用户组织提示词前先阅读 [`references/prompting.md`](references/prompting.md)。[指南第 2 页](../../docs/guide/02-poteto-mode.md)提供了完整示例。

`/poteto-mode` 能否在多轮对话间持续生效，取决于启动方式：

- 输入 `/poteto-mode` 后直接按回车键，只会将该技能附加到当前这一条消息上，随着对话推进效力会逐渐消退。
- 在 Mac 上按 `Option+Enter`、在 Windows 上按 `Alt+Enter`，或在技能条目上选择 `Use as Mode`，会将其设为自定义模式（`Custom Mode`）。在用户退出该模式前，它会在每一轮对话中持续生效，同时不会干扰日常闲聊轮次。
- Cursor 官方文档指出 `Custom Modes` 目前在 Agents Window 与 CLI 中可用；在其它入口使用时，请在每项新任务开头显式加上 `/poteto-mode`。

涉及此话题时附上 [Cursor 技能文档](https://cursor.com/docs/skills)链接。对话中途输入“新任务”（`new task`）即可让当前模式重新匹配一份新的执行手册。`/poteto-mode` 在执行手册各步骤内部派发的子代理默认已使用 `poteto-agent`；如果你自己在外部手动派发子代理也想保持同样风格，传入 `subagent_type: "poteto-agent"` 即可。

## 挑选合适的技能

默认答案始终是 `/poteto-mode`，它在执行过程中会按需自动调用绝大多数其它技能。只有当用户想要的深度或范围比标准执行手册更重或更轻时，才直接推荐单项技能。推荐某个技能前先实际读取该技能文件，并给出一条示例提示词。

| 用户的需求 | 对应技能 |
|---|---|
| 以严谨工程标准完成任何非琐碎任务 | [`/poteto-mode`](../poteto-mode/SKILL.md) |
| 在动手之前先确认代理真正理解了目标与问题本质 | [`/in-your-own-words`](../in-your-own-words/SKILL.md) |
| 发送提示词前把它改写得更深入而非更冗长，补上顶尖专业人士会交代的要素、一手素材与方法以及外部检验标准；只返回改写后的提示词，不直接做任务 | [`/sharpen`](../sharpen/SKILL.md) |
| 了解自己所做之物在专业领域（含相邻学科借用概念）的准确术语，逐条核对引用来源，并用专业术语重写需求描述 | [`/reframe`](../reframe/SKILL.md) |
| 摸清现有代码如何运作，或新代码应当放在哪里 | [`/how`](../how/SKILL.md) |
| 查明代码为何写成现在这样，或某个数字最初从何而来 | [`/why`](../why/SKILL.md) |
| 用直白好懂的语言讲清楚某次改动或某个子系统 | [`/teach`](../teach/SKILL.md) |
| 回顾自己近期在某个主题上的工作进展 | [`/recall`](../recall/SKILL.md) |
| 用平实语言与简明图示快速了解自上次发言以来当前会话发生了哪些变化，把所有等待用户拍板的事项逐条列出，确保只看这一条回复就能做决定 | [`/ketchup`](../ketchup/SKILL.md) |
| 像 `/ketchup` 一样汇总进展，但生成一段带字幕的幻灯片短视频，并在下方用文字附上待拍板事项 | [`/ketchup-video`](../ketchup-video/SKILL.md) |
| 查明一小段 diff 可能在改动范围之外引发哪些连锁破坏 | [`/blast-radius`](../blast-radius/SKILL.md) |
| 在编写跨越函数边界的代码前，先敲定类型定义与模块结构 | [`/architect`](../architect/SKILL.md) |
| 让多个执行子代理针对同一份任务简报独立尝试，再融合各家之长合成最佳方案 | [`/arena`](../arena/SKILL.md) |
| 使用云端代理对多个分片并行执行检查，或让多个子代理同台竞速 | [`/swarm`](../swarm/SKILL.md) |
| 让不同模型审阅同一份 diff 并设法找出漏洞 | [`/interrogate`](../interrogate/SKILL.md) |
| 在具备低成本本地测试条件时，按测试先行方式修复缺陷 | [`/tdd`](../tdd/SKILL.md) |
| 在 `.ts` 或 `.tsx` 开发中应用 TypeScript 工程规范 | [`/typescript-best-practices`](../typescript-best-practices/SKILL.md) |
| 在发起审阅前交由非原作者的审查代理清理无效注释 | [`/no-comments`](../no-comments/SKILL.md) |
| 清除文字中的 AI 套话腔调 | [`/unslop`](../unslop/SKILL.md) |
| 按工程写作标准撰写文档、RFC、README、PR 描述或 commit 信息 | [`/technical-writing`](../technical-writing/SKILL.md) |
| 用大白话把上一条回复重新讲一遍 | [`/bro`](../bro/SKILL.md) |
| 为代理建立一套可用脚本驱动应用并验证行为的自动化验证技能 | [`/create-verification-skill`](../create-verification-skill/SKILL.md) |
| 让已有的验证技能及其功能映射表重新与最新应用保持同步 | [`/maintain-verification-skill`](../maintain-verification-skill/SKILL.md) |
| 对竞态条件、不变量等常规测试极难覆盖的性质做形式化验证 | [`/create-formal-verification-skill`](../create-formal-verification-skill/SKILL.md) |
| 在受检代码变更后同步更新形式化验证模型，并判断报错源于模型过时还是真实代码缺陷 | [`/maintain-formal-verification-skill`](../maintain-formal-verification-skill/SKILL.md) |
| 将 TLA+ 模型或 Lean 4 证明渲染为 Mermaid 状态图，并标出通向每处规则违背或未证缺口的最短路径 | [`/statechart`](../statechart/SKILL.md) |
| 在汇报性能数据或据此行动前，严格核验数字的真实性 | [`/benchmark-checklist`](../benchmark-checklist/SKILL.md) |
| 执行大规模或跨模块横切改动，或安排可在离开期间自主推进、事后统一审阅的任务 | [`/figure-it-out`](../figure-it-out/SKILL.md) |
| 在运行期间持续记录决策日志，供事后复盘审阅 | [`/show-me-your-work`](../show-me-your-work/SKILL.md) |
| 为各角色选定模型与推理预算 | [`/setup-pstack`](../setup-pstack/SKILL.md) |
| 把自己的日常工作习惯提炼成个人专属工作模式技能 | [`/automate-me`](../automate-me/SKILL.md) |
| 把一次完结任务中的经验教训整理为技能文件的改进 | [`/reflect`](../reflect/SKILL.md) |
| 防止代理在当前仓库反复犯同样的错误 | [`/correct`](../correct/SKILL.md) |
| 审计面向代理的说明文档，把可强制检验的规则替换为代码与自动检查，再通过盲测消融删掉无效文字 | [`/no-prose`](../no-prose/SKILL.md) |
| 搭建一个点击按钮即可通过 Webhook 唤醒 Grok Bot 的页面 | [`/make-bot-ui`](../make-bot-ui/SKILL.md) |
| 了解 pstack 的整体用法与导航 | `/poteto-help` |

如果同级目录下新增了上表未收录的技能目录，直接读取它的 frontmatter 并按 `description` 路由。`principle-*` 系列目录统一在下文“执行手册与工程原则”一节说明。

易混淆技能辨析：

- `/how` 解释代码目前是怎么运作的；`/why` 解释当初为什么要这样设计；`/teach` 会调用其中之一或两者并用通俗语言把来龙去脉讲明白。
- `/arena` 给每个执行子代理发同一份任务简报，最后取长补短合并出最优解；`/swarm` 把工作拆成并行分片或竞速任务，最终汇总成一份报告。
- `/interrogate` 专门挑刺审阅 diff 本身；`/blast-radius` 排查 diff 范围之外可能受波及的地方，并证实让本次改动安全成立的关键事实。
- `/recall` 跨近期多个会话重建上下文；`/ketchup` 只汇总当前会话自用户上一条消息以来的进展。要接手某个特定历史会话或分支，应使用接手未完成会话（`session-pickup`）执行手册。
- `/figure-it-out` 负责为复杂任务设计一套严谨的完整执行方案；全自动运行（`autonomous-run`）执行手册负责驱动单项任务持续跑到满足结束条件为止。
- `/correct` 从代理反复踩中的具体错误出发，把修复措施固化下来；`/no-prose` 自顶向下审计现有的文档、规则与技能，通过盲测消融删掉不起作用的文字。

以下能力不在 pstack 内：

- `/deslop`、`control-cli` 与 `control-ui` 由 `cursor-team-kit` 插件提供。
- `/loop` 与 `/create-skill` 是 Cursor 内置功能。
- pstack 没有 `/orchestrate` 技能；如果斜杠菜单里出现了 `/orchestrate`，那是由其它插件提供的。

## 执行手册与工程原则

执行手册是内置在 `/poteto-mode` 里的分步操作清单，不是独立技能，因此没有专属斜杠命令。在 `/poteto-mode` 下直接描述任务会自动匹配执行手册，也可以用以下口令直接点名调用：

- 输入“跟进这个 PR”（`babysit this pr`）或“查看 PR 123 的状态”（`check on pr 123`）会运行 PR 跟进维护（`babysit`）。它会把 PR 一路推进到可合并状态后停下；除非用户明确要求合并或交付，否则不会自动合并。
- 输入“合入整条 PR 栈”（`land the stack`）会运行合并交付（`shipping`）。
- 输入“接手这个分支”（`take over this branch`）会运行接手未完成会话（`session-pickup`）。
- 输入“安全暂停”（`pause safely`）会运行安全暂停（`pause-safely`）。
- 输入“全自动跑完这个队列”（`full autopilot on this queue`）会运行全自动队列合并（`autopilot-full`）；输入“全自动跑，但不要合并”（`autopilot, don't merge`）会运行全自动构建 PR 栈（`autopilot-stack`）。
- 输入“运行评测执行手册”（`run the eval playbook`）会运行评测（`eval`）。

如果不加 `/poteto-mode`，直接输入 `babysit this pr` 这类短语可能会触发 Cursor 自带的同名内置技能。[`poteto-mode`](../poteto-mode/SKILL.md) 的执行手册章节列出了全部执行手册。[指南第 6 页](../../docs/guide/06-verify-and-ship.md)详细介绍了发起 PR、跟进维护与合并交付的完整流程。

pstack 没有单独的规划技能，直接配合 Cursor 的 Plan Mode 使用即可。遇到跨越多个阶段或需要拆分多层 PR 栈的任务时，让 `/poteto-mode` 制定计划会触发[多阶段执行计划手册](../poteto-mode/playbooks/multi-phase-plan.md)，它只负责写出计划文件而不直接改代码。遇到待拍板的设计分歧时，先用原型验证（`prototype`）执行手册或 `/architect` 在代码层面把问题敲定。

工程原则是由 `/poteto-mode` 按需读取并在回复中明确引用的单规则技能。用户很少直接手动调用它们，通常只需在对话中点出原则名称来纠偏引导，例如“应用用真实运行结果说话原则，给我看真实运行输出”。当然，直接输入 `/principle-<name>` 依然可以按需加载对应原则。[指南第 8 页](../../docs/guide/08-principles.md)列出了全部工程原则。

## 排查跑偏或异常的运行

| 常见症状 | 解决办法 |
|---|---|
| 聊了几轮之后严谨模式不再起作用 | 启动时直接按了回车键。请改为启动为自定义模式（`Custom Mode`），或者在每项新任务开头加上 `/poteto-mode`。 |
| 随口问个问题却被当成了上一项任务的下一步 | 开头先说“新任务”（`new task`），或者直接说明这一轮不需要套用工作模式。 |
| 刚修改的模型配置没有生效 | `/setup-pstack` 生成的规则只对新开启的会话生效，请新开一个聊天窗口。 |
| 运行消耗的 token 超出预期 | 参阅上文“完成初始化配置”中关于成本与降本的说明。 |
| 某个技能没有自己自动触发 | 只有 `/setup-pstack` 会根据自然语言自动加载；其余技能只有在用户显式输入斜杠命令或由 `/poteto-mode` 按步骤调度时才会加载，且每次运行并不会用到全部技能。 |
| 多个并行代理互相覆盖了对方的修改 | 为每个代理分配独立的 worktree，或者改用云端代理（每个云端代理拥有各自独立的运行机器）。 |
| 通宵运行的任务一直在跑却没产出完整结果 | `/loop` 需要绑定可明确判定通过或失败的检查条件，而不是单纯设定运行时长。详见[指南第 7 页](../../docs/guide/07-overnight.md)。 |
| 代理仅凭构建编译通过就宣称任务完成 | 要求它给出实际命令输出、操作流程实录、落库数值或性能采样文件，这就是**用真实运行结果说话**（`principle-prove-it-works`）原则。 |

遇到运行中途跑偏时，[`references/prompting.md`](references/prompting.md) 提供了单行纠偏话术。[指南第 10 页](../../docs/guide/10-recipes-and-pitfalls.md)收录了更多常见误区与值得直接复用的提示词模板。

## 按个人习惯定制 pstack

- [`/automate-me`](../automate-me/SKILL.md) 能从用户的历史对话中提炼出一份个人工作模式技能，与 `/poteto-mode` 搭配使用。
- 任务结束后运行 [`/reflect`](../reflect/SKILL.md)，可将该次会话的经验教训转化为经用户确认的技能改进。
- 输入 `/poteto-mode 为 <某工作流> 编写一个技能` 会运行编写技能（`authoring-a-skill`）执行手册；评测（`eval`）执行手册则用于对技能改动做盲测检验。
- 如果发现某个技能本身表现异常，单独开一个 PR 去修这个技能，不要混在当时正在做的业务功能改动里一起提。

[指南第 9 页](../../docs/guide/09-make-it-yours.md)对以上各项均有详细介绍。

## 回复格式要求

开门见山先给答案。代码块中最多只给一条示例提示词（有现成匹配项时优先根据 [`references/recipes.md`](references/recipes.md) 改写），随后附上答案来源文件的链接。除非用户明确要求查看完整全景导航，否则保持简短精炼。
