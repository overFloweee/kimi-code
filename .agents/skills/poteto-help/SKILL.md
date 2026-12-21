---
name: poteto-help
description: 引导用户完成本地配置、使用 /poteto-mode，以及为具体任务挑选合适的技能、执行手册或工程原则。输入 /poteto-help 并附上问题即可调用。
disable-model-invocation: true
---

# Poteto 帮助指南

回答用户关于本套工程技能栈的提问，给出一段可直接复制发送的提示词，并指明答案对应的技能文件。面对咨询类问题时，不要直接动手执行任务。用户问的是用法，真正跑一次完整工作流会消耗不少上下文与 token，应当把提示词交给用户自己决定是否发送。

直接要求干活的消息（例如“用严谨模式修好这个 bug”）不属于咨询问题。此时应直接读取 [`poteto-mode`](../poteto-mode/SKILL.md) 并按其规范执行任务。

本文件负责将各类问题路由到承载具体细节的技能文件与参考资料。引用任何目标文件前必须先实际读取它；一旦本索引与目标文件内容有出入，一律以目标文件为准。

## 弄清用户的真实诉求

结合当前消息与对话上下文推断用户诉求。如果问题已经点明具体场景（如“哪个技能用来审阅 PR？”），直接跳到对应章节作答。如果诉求仍不明确，先抛出一道包含以下选项的单选题，等用户选定后只回答所选部分：

- 完成初始化配置
- 用 `/poteto-mode` 开始一项任务
- 为具体场景挑选技能
- 排查跑偏或异常的运行
- 复盘与演进技能

检查会影响回答内容的本地环境状态，且仅在确实影响答案时才提及：

- 若尚未创建本地个人配置文件，说明当前所有角色均默认复用当前会话的原生子代理。
- 项目中没有 `verify-*` 技能或其它应用控制脚本，意味着代理缺少以脚本方式驱动应用的手段。当用户询问如何证明改动真实可用时，提示可使用 `/create-verification-skill`。

## 完成初始化配置

1. 按需运行 [`/setup-pstack`](../setup-pstack/SKILL.md)，用自然语言记录本机偏好的多模型家族选派与个人配置；未配置时全部角色默认使用当前会话的原生子代理。
2. 使用 `/poteto-mode` 启动一项真实任务，写明目标以及可明确判定通过或失败的验收检查项。

所有技能均启用了 `disable-model-invocation: true`，平时不会占用常规会话上下文，只有在用户显式输入斜杠命令或由主模式按步骤调度时才按需读取。可主动提议参照 [`references/prompting.md`](references/prompting.md) 帮用户润色提示词。

## 用 `/poteto-mode` 开始一项任务

`/poteto-mode` 会将任务匹配到对应的执行手册，把执行手册的步骤复制到待办清单中，并按步骤需要自动调度其它技能。一条好的提示词只需写明目标与验收标准，不必手动罗列要调用的技能，因为手写的调用顺序往往会漏掉或打乱执行手册原本安排好的关键步骤。帮用户组织提示词前先阅读 [`references/prompting.md`](references/prompting.md)。

对话中途切换无关话题时，在开头先说“新任务”（`new task`），即可让当前会话重新匹配一份新的执行手册。

## 挑选合适的技能

默认答案始终是 `/poteto-mode`，它在执行过程中会按需自动调用绝大多数其它技能。只有当用户想要的深度或范围比标准执行手册更重或更轻时，才直接推荐单项技能。推荐某个技能前先实际读取该技能文件，并给出一条示例提示词。

| 用户的需求 | 对应技能 |
|---|---|
| 以严谨工程标准完成任何非琐碎任务 | [`/poteto-mode`](../poteto-mode/SKILL.md) |
| 在动手之前先确认代理真正理解了目标与问题本质 | [`/in-your-own-words`](../in-your-own-words/SKILL.md) |
| 发送提示词前把它改写得更深入而非更冗长，只返回改写后的提示词 | [`/sharpen`](../sharpen/SKILL.md) |
| 了解自己所做之物在专业领域的准确术语并用准确术语重写需求描述 | [`/reframe`](../reframe/SKILL.md) |
| 摸清现有代码如何运作，或新代码应当放在哪里 | [`/how`](../how/SKILL.md) |
| 查明代码为何写成现在这样，或某个数字最初从何而来 | [`/why`](../why/SKILL.md) |
| 用平实语言与简明图示快速了解自上次发言以来当前会话的变化与待拍板事项 | [`/ketchup`](../ketchup/SKILL.md) |
| 像 `/ketchup` 一样汇总进展，但生成一段带字幕的幻灯片短视频 | [`/ketchup-video`](../ketchup-video/SKILL.md) |
| 查明一小段 diff 可能在改动范围之外引发哪些连锁破坏 | [`/blast-radius`](../blast-radius/SKILL.md) |
| 在编写跨越函数边界的代码前，先敲定类型定义与模块结构 | [`/architect`](../architect/SKILL.md) |
| 让多个候选子代理针对同一份任务简报独立尝试，再融合各家之长合成最佳方案 | [`/arena`](../arena/SKILL.md) |
| 让多个独立子代理审阅同一份 diff 并通过真实运行攻破找出漏洞 | [`/interrogate`](../interrogate/SKILL.md) |
| 在 `.ts` 或 `.tsx` 开发中应用 TypeScript 工程规范 | [`/typescript-best-practices`](../typescript-best-practices/SKILL.md) |
| 在发起审阅前交由独立子代理清理无效注释并根治临时变通代码 | [`/no-comments`](../no-comments/SKILL.md) |
| 清除文字中的 AI 套话腔调 | [`/unslop`](../unslop/SKILL.md) |
| 按工程写作标准撰写文档、RFC、README、PR 描述或 commit 信息 | [`/technical-writing`](../technical-writing/SKILL.md) |
| 用大白话把上一条回复重新讲一遍 | [`/bro`](../bro/SKILL.md) |
| 为代理建立一套可用脚本驱动应用并验证行为的自动化验证技能 | [`/create-verification-skill`](../create-verification-skill/SKILL.md) |
| 让已有的验证技能及其功能映射表重新与最新应用保持同步 | [`/maintain-verification-skill`](../maintain-verification-skill/SKILL.md) |
| 在汇报性能数据或据此行动前，严格核验数字的真实性 | [`/benchmark-checklist`](../benchmark-checklist/SKILL.md) |
| 执行大规模或跨模块横切改动，或安排可在离开期间自主推进的任务 | [`/figure-it-out`](../figure-it-out/SKILL.md) |
| 在运行期间持续记录决策日志，供事后复盘审阅 | [`/show-me-your-work`](../show-me-your-work/SKILL.md) |
| 配置本机多模型家族选派与个人偏好 | [`/setup-pstack`](../setup-pstack/SKILL.md) |
| 把一次完结任务中的经验教训整理为技能文件的改进 | [`/reflect`](../reflect/SKILL.md) |
| 防止代理在当前仓库反复犯同样的错误 | [`/correct`](../correct/SKILL.md) |
| 了解本套工程技能栈的整体用法与导航 | `/poteto-help` |

如果同级目录下新增了上表未收录的技能目录，直接读取它的 frontmatter 并按 `description` 路由。`principle-*` 系列目录统一在下文“执行手册与工程原则”一节说明。

易混淆技能辨析：

- `/how` 解释代码目前是怎么运作的；`/why` 解释当初为什么要这样设计。
- `/interrogate` 专门挑刺审阅并实际运行复现 diff 本身的漏洞；`/blast-radius` 排查 diff 范围之外可能受波及的地方，并证实让本次改动安全成立的关键事实。
- `/ketchup` 汇总当前会话自用户上一条消息以来的进展；要接手某个特定历史会话或分支，应使用接手未完成会话（`session-pickup`）执行手册。
- `/figure-it-out` 负责为大规模横切任务设计完整分阶段方案；自主循环运行（`autonomous-run`）执行手册负责驱动单项任务持续跑到满足结束条件为止。

## 执行手册与工程原则

执行手册是内置在 `/poteto-mode` 里的分步操作清单，不是独立技能，因此没有专属斜杠命令。在 `/poteto-mode` 下直接描述任务会自动匹配执行手册，也可以直接点名调用：

- 跟进 PR 或查看 PR 状态会运行 PR 跟进维护（`babysit`），把 PR 一路推进到可合并状态后停下，不自动合并。
- 接手某个既有分支或前序工作会运行接手未完成会话（`session-pickup`）。
- 请求安全暂停当前进度会运行安全暂停（`pause-safely`）。
- 要求批量全自动推进 PR 栈但不自动合并会运行全自动构建 PR 栈（`autopilot-stack`）。

工程原则是由 `/poteto-mode` 按需读取并在回复中明确引用的单规则技能。用户通常只需在对话中点出原则名称来纠偏引导，例如“应用用真实运行结果说话原则，给我看真实运行输出”。直接输入 `/principle-<name>` 也可以按需加载对应原则。

## 排查跑偏或异常的运行

| 常见症状 | 解决办法 |
|---|---|
| 随口问个问题却被当成了上一项任务的下一步 | 开头先说“新任务”（`new task`），或者直接说明这一轮不需要套用工作模式。 |
| 某个技能没有自己自动触发 | 技能只有在用户显式输入斜杠命令或由 `/poteto-mode` 按步骤调度时才会加载，每次运行并不会用到全部技能。 |
| 多个并行子代理互相覆盖了对方的修改 | 为每个并发写代码的子代理分配独立的 Git `worktree`。 |
| 长时间自主运行的任务一直在跑却没收敛 | 退出条件需要绑定可明确判定通过或失败的检查项，而不是单纯设定运行时长。 |
| 代理仅凭构建编译通过就宣称任务完成 | 要求它给出实际命令输出、界面实测画面、落库数值或性能采样文件，遵循**用真实运行结果说话**（`principle-prove-it-works`）原则。 |

遇到运行中途跑偏时，[`references/prompting.md`](references/prompting.md) 提供了单行纠偏话术，[`references/recipes.md`](references/recipes.md) 收录了值得直接复用的提示词模板。

## 复盘与演进技能

- 任务结束后运行 [`/reflect`](../reflect/SKILL.md)，可将该次会话的长期经验转化为经用户确认的技能改进。
- 发现代理在当前仓库反复踩同一类坑时运行 [`/correct`](../correct/SKILL.md)，从架构、类型或自动检查层面根除同类错误。
- 如果发现某个技能本身需要调整，单独开一个 PR 去修这个技能，不要混在当时正在做的业务功能改动里一起提。

## 回复格式要求

开门见山先给答案。代码块中最多只给一条示例提示词（有现成匹配项时优先根据 [`references/recipes.md`](references/recipes.md) 改写），随后指明答案来源文件。除非用户明确要求查看完整全景导航，否则保持简短精炼。
