# 用 24 条工程原则名称精准纠偏

这套技能栈将 24 条核心软件工程经验做成了独立的单规则技能。[`/kc-mode`](../../../kc-mode/SKILL.md) 在启动每项多步骤任务时都会先扫一遍原则索引，遇到触发场景时完整读取对应的独立原则文件，并在回复中明确点出哪条原则改变了哪项具体决策。

你平时不需要拿原则当独立任务去启动，而是直接**在对话中点出原则的名字来给代理纠偏定向**。每一个原则名字背后都对应着代理已经读透的一整套具体准则，一句话点名往往比手写一大段叮嘱精准得多。

## 实战纠偏示例

当看到代理准备在三个旧适配器外面再硬套第四个兼容包装层时：

```text
应用先做减法再做加法（principle-subtract-before-you-add），先把废弃的旧适配器删干净，再在剩下的结构上设计。
```

当代理仅凭类型检查和构建通过就宣称大功告成时：

```text
应用用真实运行结果说话（principle-prove-it-works），跑一遍真实的导入命令，把实际落盘的记录发给我看。
```

当两个并行尝试准备往同一个分支或目录里写文件时：

```text
应用先隔离共享状态再考虑串行化（principle-separate-before-serializing-shared-state），给每个尝试分配独立的工作树，不要加锁串行。
```

每句话都能立刻起效，因为背后的规则边界非常具体。代理在回复中还必须交代这条原则具体改变了哪一步选择；如果只贴了个原则名字却说不出改变了什么选择，说明它只是嘴上喊口号而没有真正落实。

## 24 条工程原则速览

**核心原则**（决定该写多少代码、何时推翻重想）：

- [克制改动原则（`principle-laziness-protocol`）](../../../principle-laziness-protocol/SKILL.md)：优先删代码、收拢判断逻辑，用能解决问题的最小改动完成任务。
- [数据结构先行（`principle-foundational-thinking`）](../../../principle-foundational-thinking/SKILL.md)：动笔写业务逻辑前先定准核心类型、脚手架顺序与并发共享状态。
- [从零推演设计（`principle-redesign-from-first-principles`）](../../../principle-redesign-from-first-principles/SKILL.md)：把新需求当作系统从第一天起就存在的基础前提重想结构，不在外围打补丁。
- [质疑前提假设（`principle-attack-the-premise`）](../../../principle-attack-the-premise/SKILL.md)：当基于同一前提的连续两次修复都倒在同一道检查项时，先把前提写出来直接验证它是否成立。
- [先做减法，再做加法（`principle-subtract-before-you-add`）](../../../principle-subtract-before-you-add/SKILL.md)：动手加新功能前，先清掉无用的历史死代码和多余校验。
- [降低代码阅读负担（`principle-minimize-reader-load`）](../../../principle-minimize-reader-load/SKILL.md)：拍平只有一个调用方的转发包装层，缩小可变状态的作用域。
- [直奔目标架构（`principle-outcome-oriented-execution`）](../../../principle-outcome-oriented-execution/SKILL.md)：在阶段清晰的重写中直接向目标架构收敛，不留用完即弃的过渡兼容代码。
- [用户体验优先（`principle-experience-first`）](../../../principle-experience-first/SKILL.md)：实现省事与良好体验冲突时永远选用户体验（包括终端用户与接手维护代码的同事），宁少勿糙。
- [多方案原型比选（`principle-exhaust-the-design-space`）](../../../principle-exhaust-the-design-space/SKILL.md)：面对没有先例的新交互或架构决策，拍板前先做 2 到 3 个竞争原型横向对比。
- [把工作做成工具（`principle-build-the-lever`）](../../../principle-build-the-lever/SKILL.md)：处理复杂修改、迁移或核验时，做出可供审阅者重跑验证的脚本或工具，不靠纯手工硬改。

**架构原则**（决定状态归属、边界校验与接口演进）：

- [用数据结构表达业务领域（`principle-model-the-domain`）](../../../principle-model-the-domain/SKILL.md)：把反复出现的业务规则放进状态机、强类型模型或映射表，取代散落各处的条件判断。
- [严守系统边界（`principle-boundary-discipline`）](../../../principle-boundary-discipline/SKILL.md)：在系统入口边界一次性完成外部数据解析校验，系统内部信任类型约束并保持纯函数逻辑。
- [善用类型系统约束（`principle-type-system-discipline`）](../../../principle-type-system-discipline/SKILL.md)：让非法业务状态在类型层面根本写不出来，为基础类型打上语义区分标签并穷尽分支。
- [保证操作幂等（`principle-make-operations-idempotent`）](../../../principle-make-operations-idempotent/SKILL.md)：设计可能中断重试的命令或循环时，确保重跑多少次都收敛到同一个正确终态。
- [一步到位迁移调用方并删除旧接口（`principle-migrate-callers-then-delete-legacy-apis`）](../../../principle-migrate-callers-then-delete-legacy-apis/SKILL.md)：引入新内部接口时，在同一波改动里迁完所有旧调用方并彻底删掉旧接口。
- [先隔离共享状态，再考虑串行化（`principle-separate-before-serializing-shared-state`）](../../../principle-separate-before-serializing-shared-state/SKILL.md)：并发执行体可能写同一目标时，优先彻底消除状态共享而非忙着加锁。

**验证原则**（定义什么才算真凭实据）：

- [用真实运行结果说话（`principle-prove-it-works`）](../../../principle-prove-it-works/SKILL.md)：直接检查真实运行产物，不拿间接指标或编译通过充数。
- [深挖并修复根因（`principle-fix-root-causes`）](../../../principle-fix-root-causes/SKILL.md)：先复现并顺着症状一直追到系统最早出错的源头修复，不在下游糊判空补丁。
- [拆分为可独立验证的小步提交（`principle-sequence-verifiable-units`）](../../../principle-sequence-verifiable-units/SKILL.md)：每个小单元都以验证通过收尾再开下一个，按能自证合理性的顺序编排提交栈。
- [测试外部行为，而非内部实现（`principle-test-behavior-not-implementation`）](../../../principle-test-behavior-not-implementation/SKILL.md)：测试只断言使用者可见的外部结果，外部行为坏了必红、仅改内部实现照绿。
- [解释清数据背后的原因（`principle-explain-the-number`）](../../../principle-explain-the-number/SKILL.md)：采信任何实测数字前必须指明限制它的瓶颈，并排除测偏或缓存噪声（配合 [`/benchmark-checklist`](../../../benchmark-checklist/SKILL.md) 落地）。

**委派原则**（让多代理协作井然有序）：

- [保护上下文窗口（`principle-guard-the-context-window`）](../../../principle-guard-the-context-window/SKILL.md)：把大段日志与广度文件读取下放给子代理，主会话只留精炼摘要。
- [可逆工作不要停下等人工确认（`principle-never-block-on-the-human`）](../../../principle-never-block-on-the-human/SKILL.md)：可逆的常规工作直接推进并展示结果，让人在事后按需纠偏。

**元原则**：

- [把经验固化到工具与检查中（`principle-encode-lessons-in-structure`）](../../../principle-encode-lessons-in-structure/SKILL.md)：同一句叮嘱写了第二次时，把它变成 lint 规则、类型检查或脚本（配合 [`/correct`](../../../correct/SKILL.md) 治理整个仓库）。

完全不需要死记硬背这张表。先扫一眼留个印象，下次抓到代理犯某类典型毛病时翻回来点一次名，用过两次就自然成肌肉记忆了。

下一篇：[持续改进技能与仓库防错环境](./09-make-it-yours.md)。
