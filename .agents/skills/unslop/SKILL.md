---
name: unslop
description: 清除各类文稿中的 AI 写作套话与痕迹。
disable-model-invocation: true
---

# 去除 AI 套话

修改文本以清除 AI 写作套路。对照下方清单逐项排查并改写，保留原意并契合目标语气。

规则编号是供其他技能引用的固定标识，已删规则保留编号空缺。

3. 删掉句尾不补充新事实的 `"-ing"` 分词短语（如 `"highlighting..."`、`"ensuring..."`）。
5. 禁止模糊归因（如 `"experts believe"`），指明具体出处，否则删掉。
7. 禁用 AI 高频套话词：`additionally`、`crucial`、`delve`、`enhance`、`foster`、`landscape`、`pivotal`、`showcase`、`testament`、`underscore`、`vibrant`。
8. 直接写 `"is"` 或 `"has"`，不用 `"serves as"`、`"stands as"`、`"boasts"`、`"features"`。
9. 禁用 `"not just X, but Y"` 句式，直陈核心观点。
10. 不要强行凑成三点排比。
11. 同一事物只用一个名称，直接重复使用该词。
12. 除非 X 与 Y 确实处在同一连续刻度上，否则禁用 `"from X to Y"` 句式。
13. 禁用长破折号 `—`、短破折号 `–` 或拿连字符充当破折号，也不要改用括号替代，一律改用句号或逗号。
14. 冒号只放在列表或示例之前，严禁在句中充当连接词。
15. 不要逢专有名词或缩写词就加粗。
16. 禁止用“加粗标签加冒号”重复后文开头（如 `"**Performance:** Performance improved..."`）；以句号结尾且引出新细节的加粗导语可以使用。
17. 英文标题采用仅首词首字母大写格式。
18. 禁用装饰性 Emoji 表情符号。
19. 使用直引号。
20. 禁用聊天机器人客套话（如 `"I hope this helps!"`、`"Let me know if..."`）。
22. 开头不寒暄、不夸赞、不附和，直接回答。
23. 删掉凑字废话，把 `"in order to"` 改为 `"to"`，删掉 `"it is important to note that"`。
24. 保留余地的推测词最多只用一层，如 `"may"`。
25. 不写空洞的总结陈词，只写具体计划或事实。
26. 禁用抽象隐喻名词：`substrate`、`wedge`、`vector`、`nexus`、`primitive`、`harness`、`surface`、`scaffolding`、`paradigm`、`ratchet`、`north star`、`flywheel`，改用具体直白的词。
27. 直说它做了什么，不写主观观感；给出具体机制或数字，删掉换到任何其他项目文档里都照样能用的空话。
28. 一句只讲一层意思，需要重读才能看懂的句子一律拆短。
29. 使用主动语态，除非执行主体不明或无关紧要，否则一律点明主语。
30. 删掉修饰副词或换用更准确的动词，直接给出量化数字。
31. 用朴实直白的词，写 `"use"`，不写 `"utilize"` 或 `"leverage"`。
32. 只要有字面直白说法，就不用比喻、格言警句、拟人化代码描写或修辞性动词。
33. 写出带完整冠词与谓语动词的完整句子，把箭头符号和随手缩写展开写全。
