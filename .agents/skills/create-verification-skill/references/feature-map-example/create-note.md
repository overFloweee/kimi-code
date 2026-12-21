# 创建笔记

用户可通过浏览器或 CLI 保存带标题的笔记、取消未完成的草稿，并从另一个用户可见视图确认笔记已成功保存。

## 子功能

- `create-open`：从各个浏览器入口打开空白编辑器。
- `create-save`：持久化保存笔记标题与正文。
- `create-cancel`：放弃浏览器中未完成的草稿。
- `create-cli`：从终端创建相同结构的笔记。

## 用户进入路径

- 点击浏览器工具栏中的 `New note` 按钮。
- 在浏览器焦点不处于可编辑输入框时按下 `n` 键。
- 在终端运行 `notes create --title <title> --body <body>`。

## 使用 control-notes 驱动

前置条件：

- Notes 在 `http://127.0.0.1:4173` 运行正常。
- 当前不存在标题为 `Release checklist` 的笔记。
- `control-notes doctor` 返回预期的 URL 和一次性数据目录。

- **打开编辑器。** 选择 `New note`。运行 `control-notes browser click --role button --name "New note"`。页面出现名为 `Note editor` 的表单，且焦点位于 `Title` 文本框内。
- **输入内容。** 填写标题和正文。运行 `control-notes browser fill --role textbox --name "Title" --value "Release checklist"` 和 `control-notes browser fill --role textbox --name "Body" --value "Tag and publish"`。`Save note` 按钮变为可用状态。
- **保存笔记。** 选择 `Save note`。运行 `control-notes browser click --role button --name "Save note"`。页面出现名为 `Note saved` 的状态提示，且标题显示为 `Release checklist`。
- **确认持久化。** 返回笔记列表并重新打开该笔记。运行 `control-notes browser click --role link --name "All notes"` 和 `control-notes browser click --role link --name "Release checklist"`。编辑器中正确显示已保存的标题和正文。
- **取消草稿。** 新建一篇笔记，输入 `Discard me` 后选择 `Cancel`。依次运行 `control-notes browser click --role button --name "New note"`、`control-notes browser fill --role textbox --name "Title" --value "Discard me"` 和 `control-notes browser click --role button --name "Cancel"`。页面返回笔记列表，且列表中没有 `Discard me` 链接。
- **CLI 入口。** 创建第二篇笔记。运行 `control-notes cli -- notes create --title "CLI note" --body "Created from terminal" --format json`。退出码为 `0`，且标准输出包含新笔记的 ID 和标题。
- **留存证据。** 从 `All notes` 重新打开并查看两篇已保存的笔记。运行 `control-notes browser snapshot --aria --path artifacts/create-note/list.aria.txt` 和 `control-notes browser screenshot --path artifacts/create-note/list.png`。生成的证据产物中同时显示 `Release checklist` 和 `CLI note`。

## 注意事项

- 当焦点在文本框内时按下 `n` 键会直接输入字符，而不会打开新编辑器。
- 保存时会自动去除标题首尾空白字符。断言时应检查页面渲染出的标题，不要检查草稿输入值。
- 仅凭保存成功的状态提示不足以作为验证证据，必须从列表中重新打开该笔记进行确认。
- 在清理测试数据时删除 `Release checklist` 和 `CLI note`，但保留它们的验证证据产物。
