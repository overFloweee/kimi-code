---
name: principle-migrate-callers-then-delete-legacy-apis
description: "引入新的内部接口且旧调用方仍然存在时应用。在同一波改动中迁移所有调用方并删掉旧接口，不要保留兼容层。"
disable-model-invocation: true
---

# 一步到位迁移调用方并删除旧接口

- 更新测试以断言新契约，并删掉只保护重构前实现细节的旧测试

**适用条件：**
- 没有外部用户依赖向后兼容
- 项目能够承受协同推进的破坏性变更
- 新接口属于简化或重构工作的一部分
