<!--
Thank you for your contribution to Kimi Code!
External PRs are accepted for approved bug fixes only: link an issue that a maintainer has approved (an `/approve` comment). External feature PRs are not accepted.
外部 PR 仅接受获批准的 bug 修复：请链接维护者已批准（`/approve` 评论）的 issue；不接受外部 feature PR。

See https://github.com/MoonshotAI/kimi-code/blob/main/CONTRIBUTING.md for more.
-->

## 截图与录屏

<!-- 仅当 Kimi Code 产品本身的用户可见界面或命令行输出发生变化时必填（含 TUI、桌面端、Web、VS Code 插件与 CLI 可见输出）。
     TUI 改动同样提供真实终端画面截图或录屏，不拿纯文本代码块替代；可选在图中加框标注重点。
     仓库工程配置、技能、CI、测试或纯内部重构无产品可见变化时，直接删去本节。 -->

## 背景与目标

<!-- 用 2 到 3 句平实的话说清真实背景与要解决的问题；关联 issue 写明 Resolve #编号，缺陷修复顺带一句话交代根因。 -->

## 主要改动

<!-- 用 3 到 5 条单行短句概括本次改动。每条只说一件事（约 20 到 35 字），去掉加粗前缀和括号枚举，每行最多保留 1 个行内代码框。 -->

## 产品行为变更

<!-- 仅记录 Kimi Code 产品本身对最终用户的外显行为差异、受影响场景与回退开关。
     仓库自身工程配置、技能、CI、测试与纯内部重构无 Kimi Code 产品行为变化时，直接删去本节。 -->

## 公开 API 变更

<!-- 仅记录包级别公开 API 接缝处的变化，重点关注 pi-tui 与 kap-server 的公开导出、组件属性、事件或协议接口。
     未触及包级公开 API 时直接删去本节。 -->

## 核心设计

<!-- 可选。仅当跨模块架构复杂、单看上面几节不足以理解方案时保留，配一张简明 Mermaid 图加两三句话说明关键取舍；常规改动直接删去本节。 -->

## 检查清单

- [ ] 已阅读 [CONTRIBUTING](https://github.com/MoonshotAI/kimi-code/blob/main/CONTRIBUTING.md) 并关联对应 Issue（外部 PR 需先获维护者 `/approve`）。
- [ ] 凡涉及 Kimi Code 产品可见变化（含 TUI），均已附上真实运行截图、GIF 或录屏。
- [ ] 已补充验证本次行为的自动化测试；任何移除既有产品行为或翻转默认值的改动均已在“产品行为变更”与 changeset 中写明。
- [ ] 已按需执行 `contributing/skills/gen-changesets/SKILL.md` 与 `contributing/skills/gen-docs/SKILL.md`（无需变更记录或文档更新时同样勾选确认）。
