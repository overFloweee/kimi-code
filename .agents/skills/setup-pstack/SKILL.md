---
name: setup-pstack
description: 配置 pstack 各角色使用的模型与推理预算。探测当前可用模型并写入全局生效规则以覆盖技能默认值。适用于 /setup-pstack、“配置 pstack 模型”、“调整 pstack 预算”或修改模型选型。
---

# 初始化配置 pstack

编写 `~/.cursor/rules/pstack-models.mdc` 全局生效规则文件，为 pstack 的各个角色指定模型。

## 执行步骤

### 1. 探测可用模型

列出当前会话中可传给 `Task` 子代理的全部模型标识，以此作为可靠依据。若 Cursor 还提供了能列出用户已授权模型的接口或命令行工具，优先使用它以确保列表完整。如果无法自动探测出任何模型，请用户直接粘贴自己有权限使用的模型标识。绝不要写入未经确认可用的真实模型标识。`inherit-parent` 与 `auto` 这两个别名即使不在探测列表中也始终合法。

### 2. 读取当前配置

各角色的默认模型映射格式见下方第 5 步。若 `~/.cursor/rules/pstack-models.mdc` 已存在，先读取它，将其中的 `# budget` 行与各角色取值作为当前配置；若不存在，则从第 5 步的默认配置起步。凡是不在第 5 步角色清单中的配置行（例如 `hardest tasks`、`architect runners`、`reflect tooling` 或 `why investigators`）均属已废弃的旧角色，直接移除。

早期默认配置曾将另一款 Gemini 模型以及后来的 `gemini-4-neon-high` 放在评审专家组席位中。因此，在任何已有规则文件里，凡是专家组角色（`arena runners`、`arena cross-judge pool`、`interrogate reviewers`）中出现了 `gemini-4-neon-high`，或出现了 `gemini-4-neon-*` 以外的其他 `gemini-4-*` 条目，均属于旧版默认值，一律升级替换为 `gemini-4-neon-xhigh`。用户在其他推理档位上明确配置的 Gemini 4 Neon 条目属于个人选择，保持不动。向用户说明你替换了哪些条目。

缺少 `# defaults: 3` 标记行的规则文件来自旧版初始化向导。旧版向导为每个角色都写死了具体值，因此其中一部分其实是旧默认值而非用户主动选择。进入第 3 步前，先完成以下升级替换：

- 若 `arena cross-judge pool` 列表恰好由一个 `claude-fable-*`、一个 `claude-opus-*` 和一个 `gemini-*` 条目组成（不限顺序），直接替换为第 5 步该角色的默认列表。因为 Fable 与 Opus 同属一家厂商，能用 Fable 担任交叉裁判的场景本来就可以用 Opus。
- 将 `# budget: unlimited` 改为 `large`，因为任何角色均不运行在 `xhigh` 之上。
- 若规则文件连 `# defaults: 2` 标记行也没有，所有匹配 `grok-*` 的条目均属旧模型标识。出现在 `feature, refactoring`、`bug-fix`、`perf-issue`、`hillclimb` 或 `swarm workers` 中的旧标识，替换为第 5 步对应角色的默认值；出现在专家组角色（`arena runners`、`arena cross-judge pool`、`interrogate reviewers`）中且列表恰好由一个 `claude-opus-*` 和一个旧标识组成（不限顺序）的，替换为第 5 步对应角色的默认列表；出现在其他列表中的旧标识，逐一替换为 `claude-opus-5-5-high-fast`。

除上述情况外的其余取值（包括其他角色上的旧标识，以及所有的 `inherit-parent` 和 `auto`）均视为用户主动选择，予以保留。向用户说明你替换了哪些取值。

### 3. 选择预算、映射角色并确认

**(a) 询问推理预算。** 优先使用 `AskQuestion` 而非自由文本提问。严格按以下标签提供三个选项，若现有规则文件已记录预算档位则一并注明；若尚无规则文件，说明 `large` 与技能默认配置一致：

- `large — xhigh reasoning`
- `medium — high reasoning`
- `small — medium reasoning`

**(b) 按预算调整档位。** 从技能默认配置表生成工作配置表；若是重新运行，保留用户此前改过模型家族、列表构成或设为别名（`inherit-parent`、`auto`）的角色。模型家族按 **arena** 技能阶段 A 的定义划分，Fable 单独算作一个家族。每个角色的目标推理档位等于其默认档位按所选预算下移的结果。在 `xhigh` > `high` > `medium` > `low` 阶梯上，`large` 保持原档位，`medium` 下调一档，`small` 下调两档。任何角色不超过 `xhigh`，已到最低档的保持在最低档。大多数角色的默认档位是 `xhigh`，各预算标签名对应的正是它们调整后的档位。将该角色下每一个真实模型标识（含专家组列表中的条目）的推理档位后缀改为目标档位。推理档位位于标识末尾，或在末尾 `-fast` 之前。若替换后的标识不在第 1 步探测到的可用集合内，改用同家族中不超过目标档位的最高可用标识；若同家族无可用标识，则将该角色标为待用户手动选择。`inherit-parent` 与 `auto` 保持不变。因此，`medium` 会把 `claude-opus-5-5-xhigh-fast` 调整为 `claude-opus-5-5-high-fast`、把 `claude-opus-5-5-high-fast` 调整为 `claude-opus-5-5-medium-fast`；`small` 则分别调整为 `claude-opus-5-5-medium-fast` 与 `claude-opus-5-5-low-fast`。Opus 5.5 固定使用 `-fast` 标识，因此所有 Opus 5.5 取值均以 `-fast` 结尾。Fable 5.2 与 Gemini 没有 `-fast` 变体，切勿添加该后缀。Gemini 4 Neon 的标识范围从 `low` 到 `xhigh`（无 `max` 或 `fast` 变体），默认取最高档 `gemini-4-neon-xhigh`；专家组中的 Gemini 4 Neon 条目同样按预算从 `xhigh` 起算，在 `large` 下为 `gemini-4-neon-xhigh`、`medium` 下为 `gemini-4-neon-high`、`small` 下为 `gemini-4-neon-medium`。

**(c) 展示角色映射并请用户确认。** 列出每个角色及其对应模型，把不在可用集合内的真实模型标识标为待选择，同时列出第 2 步移除的废弃角色行。询问用户是直接确认采纳，还是单独修改某些角色；修改时提供不超过 `xhigh` 的可用探测模型以及 `inherit-parent` 和 `auto`（两者均表示该角色直接沿用父对话模型，方便开启 Auto 模式的用户全程保持在 Auto 上）作为选项。优先使用 `AskQuestion` 而非自由文本。专家组角色（`arena runners`、`interrogate reviewers`）的取值是逗号分隔列表，每个条目（含别名条目）都会启动一个子代理，因此列表长度直接决定了并发数量。`arena cross-judge pool` 同样是列表，但 `arena` 只会从中选派一名裁判，按列表先后顺序挑选第一个与父对话不同厂商的模型（Fable 与其他 Claude 模型同属一家厂商，`inherit-parent` 与 `auto` 绝不担任交叉裁判），因此请按优先级排列。`swarm workers` 是所有执行子代理的默认模型，除非竞速或对比任务为各分支单独指定了模型。

### 4. 校验合法性

即将写入的每一个真实模型标识都必须位于探测到的可用集合内，且档位不超过 `xhigh`。`inherit-parent` 与 `auto` 始终合法。如果用户选定的某个真实模型标识不可用，停下来重新请用户选择。

### 5. 写入规则文件

写入 `~/.cursor/rules/pstack-models.mdc`，包含 `alwaysApply: true`、`# defaults: 3` 标记行、记录所选标签及对应档位的 `# budget` 行，以及与 `poteto-mode` 角色名完全一致的逐角色配置行。每次覆盖写入整个文件以保证重复运行幂等。文件结构如下：

```
---
description: pstack per-role model choices (overrides skill defaults)
alwaysApply: true
---
# pstack model configuration. One line per role. Delete a line to fall back to the skill default.
# `inherit-parent` or `auto` as a value: the role runs on the parent chat model (omit Task `model` and spawn `generalPurpose`). Alias entries in a panel list still count toward its fan-out.
# defaults: 3
# budget: large (xhigh)
feature, refactoring: claude-opus-5-5-xhigh-fast
bug-fix: claude-opus-5-5-xhigh-fast
perf-issue: claude-opus-5-5-xhigh-fast
hillclimb: claude-opus-5-5-xhigh-fast
judgment and prose: claude-opus-5-5-xhigh-fast
arena runners: claude-fable-5-2-high, claude-opus-5-5-high-fast, gemini-4-neon-xhigh
arena cross-judge pool: claude-opus-5-5-high-fast, gemini-4-neon-xhigh
swarm workers: claude-opus-5-5-high-fast
interrogate reviewers: claude-fable-5-2-high, claude-opus-5-5-high-fast, gemini-4-neon-xhigh
```

### 6. 告知生效方式

告知用户规则文件已写入，并将在新开启的会话中生效。后续随时重新运行本技能即可更新配置。

### 7. 可选提议：生成项目验证技能

检查当前项目是否已具备以脚本驱动真实应用做验证的手段（如 `verify-*` 技能或现成的测试脚本）。若尚无此类手段，仅询问一次：“要不要生成一份项目本地验证技能，让代理能像真实用户一样操作应用并验证改动有效？我可以调用 `/create-verification-skill` 来生成。”用户同意则调用 `/create-verification-skill`（自动解析工作区、用户目录或插件中的安装位置）；用户拒绝则直接跳过，不要强求。

### 8. 可选提议：生成形式化验证技能

检查当前项目是否已有形式化验证技能（即针对源码运行模型检测器、定理证明器或其他验证工具的项目技能）。若没有，仅询问一次：“要不要生成一份形式化验证技能，让代理证明关键代码性质在指定范围内的所有情形下都成立，而不只覆盖测试跑到的路径？我可以调用 `/create-formal-verification-skill` 来生成。”用户同意则调用 `/create-formal-verification-skill`；用户拒绝则直接跳过，不要强求。
