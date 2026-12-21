# 搜索笔记

用户可按标题或正文内容查找笔记、打开查看命中的笔记，并明确区分“无匹配结果”与“搜索功能不可用”。

## 子功能

- `search-open`：从各个受支持的浏览器入口打开搜索框。
- `search-match`：返回标题与正文命中的结果，且不改动任何笔记数据。
- `search-open-result`：在笔记编辑器中打开选中的搜索结果。
- `search-empty`：当查询无匹配项时显示完整的空结果状态。
- `search-clear`：清空查询词并恢复显示最近笔记视图。
- `search-cli`：从终端返回相同的匹配笔记列表。

## 用户进入路径

- 点击浏览器工具栏中的 `Search` 按钮。
- 在浏览器焦点不处于可编辑输入框时按下 `/` 键。
- 在终端运行 `notes search <query>`。

## 使用 control-notes 驱动

前置条件：

- Notes 在 `http://127.0.0.1:4173` 运行正常。
- 一次性数据目录中包含标题为 `Quarterly plan`、正文为 `Draft budget` 的笔记。
- `control-notes doctor` 返回预期的 URL 和数据目录。

- **工具栏入口。** 选择 `Search` 按钮。运行 `control-notes browser click --role button --name "Search"`。页面弹出名为 `Search notes` 的对话框，且焦点位于其中的搜索输入框内。
- **快捷键入口。** 关闭对话框，将焦点移回页面并按下 `/` 键。运行 `control-notes browser press --key "/"`。页面弹出同一个对话框，且不会向页面插入斜杠字符。
- **标题匹配。** 输入 `quarterly`。运行 `control-notes browser fill --role searchbox --name "Search notes" --value "quarterly"`。`Search results` 列表中包含 `Quarterly plan`，且不包含 `Grocery list`。
- **正文匹配。** 将查询词替换为 `budget`。运行 `control-notes browser fill --role searchbox --name "Search notes" --value "budget"`。结果 `Quarterly plan` 依然可见，并附带命中正文的摘要片段。
- **打开结果。** 选择 `Quarterly plan`。运行 `control-notes browser click --role link --name "Quarterly plan"`。对话框关闭，编辑器标题显示为 `Quarterly plan`。
- **空结果状态。** 重新打开搜索框并输入 `volcano`。运行 `control-notes browser fill --role searchbox --name "Search notes" --value "volcano"`。搜索完成后出现名为 `No matching notes` 的状态提示。
- **清空查询。** 选择 `Clear search`。运行 `control-notes browser click --role button --name "Clear search"`。搜索输入框清空，结果列表切换回 `Recent notes` 区域。
- **CLI 命中搜索。** 在终端执行搜索。运行 `control-notes cli -- notes search "quarterly" --format json`。退出码为 `0`，标准输出包含一个标题为 `Quarterly plan` 的对象。
- **CLI 未命中搜索。** 搜索不存在的内容。运行 `control-notes cli -- notes search "volcano" --format json`。退出码为 `0`，标准输出为 `[]`。
- **留存证据。** 采集有搜索结果时的页面状态。运行 `control-notes browser snapshot --aria --path artifacts/search/results.aria.txt` 和 `control-notes browser screenshot --path artifacts/search/results.png`。两份证据产物均清晰显示 Notes 应用标识、查询词以及 `Quarterly plan`。

## 注意事项

- 当焦点位于编辑器或搜索输入框内时按下 `/` 键会直接输入字符，而不会打开搜索框。
- 搜索结果会在短暂防抖延迟后更新。请等待结果列表或空状态提示出现，不要使用固定时长的休眠等待。
- 除非启用 `Include archived`，否则已归档笔记不会出现在搜索结果中。
- CLI 默认输出供人阅读的文本格式。断言时请加上 `--format json` 以获得稳定的输出结构。
- 打开某条搜索结果会改变浏览器当前状态。在验证下一条查询前，请先重新打开搜索框。
