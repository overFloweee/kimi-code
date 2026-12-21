<!--
Thank you for your contribution to Kimi Code!
External PRs are accepted for approved bug fixes only: link an issue that a maintainer has approved (an `/approve` comment). External feature PRs are not accepted.
外部 PR 仅接受获批准的 bug 修复：请链接维护者已批准（`/approve` 评论）的 issue；不接受外部 feature PR。

See https://github.com/MoonshotAI/kimi-code/blob/main/CONTRIBUTING.md for more.
-->

## 截图与录屏

<!-- 凡是有产品可见行为或界面变化的改动（包含 TUI、桌面端、Web、VS Code 插件与命令行可见输出）均须提供真实运行截图、GIF 或录屏。
     TUI 改动同样提供真实终端画面截图或录屏，不拿纯文本代码块替代视觉截图；可选在图片上加框或标注突出改动重点。
     纯内部重构且无产品可见变化时，直接删去本节。 -->

## 背景与目标

<!-- 站在用户或产品视角，用 2 到 3 句话说清谁遇到了什么问题、本 PR 之后带来什么变化。
     有关联 issue 时写明 Resolve #编号；属于缺陷修复时顺带用一两句话交代根因。 -->

## 产品行为变更

<!-- 站在用户或外部调用方的黑盒视角，用简短条目写明改动前后的可感知行为差异、受影响的使用场景或人群，以及破坏性变更是否有配置开关可回退。
     不要写白盒代码实现流水账。纯内部重构且外部可观测行为完全不变时删去本节，并在“背景与目标”中点明外部行为不变。 -->

## 公开 API 变更

<!-- 仅记录包级别公开 API 接缝处的变化，重点关注 pi-tui 与 kap-server 的公开导出、组件属性、事件或协议接口。
     用简短列表或签名代码块说明新增、修改或废弃的公开接口与兼容性影响；未触及包级公开 API 时直接删去本节。 -->

## 核心设计

<!-- 可选。仅当改动跨越多个模块、单看黑盒行为不足以理解整体方案时保留，优先用一张简明 Mermaid 结构图或时序图配几句话说明关键设计取舍。
     不罗列文件修改清单与白盒代码细节；改动直观清晰时直接删去本节。 -->

## 检查清单

- [ ] 已阅读 [CONTRIBUTING](https://github.com/MoonshotAI/kimi-code/blob/main/CONTRIBUTING.md) 并关联对应 Issue（外部 PR 需先获维护者 `/approve`）。
- [ ] 凡涉及产品可见行为变化（含 TUI），均已附上真实运行截图、GIF 或录屏。
- [ ] 已补充验证本次行为的自动化测试；任何移除既有行为或翻转默认值的改动均已在“产品行为变更”与 changeset 中写明。
- [ ] 已按需执行 `contributing/skills/gen-changesets/SKILL.md` 与 `contributing/skills/gen-docs/SKILL.md`（无需变更记录或文档更新时同样勾选确认）。
