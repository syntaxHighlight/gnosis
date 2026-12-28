---
name: setup-project
description: 为项目建立统一 Gnosis 约定（产物位置、项目规则与 `.gnosis/project.json`），并核对项目配置与本地工单结构；用于接入新项目或检查配置与 `issues/`。
disable-model-invocation: true
---

# 项目接入

先检查项目现有 `AGENTS.md` / `CLAUDE.md`、`.gitignore` / `.git/info/exclude`、工单说明、术语与 ADR、`issues/`、`.scratch/` 和 `.gnosis/project.json`。按用户请求建立项目约定或核对指定范围；普通分析可直接沿用项目现有规则。

<!-- @include: partials/gnosis-paths.md -->
Gnosis 统一产物路径固定为：长期知识 `GLOSSARY.md`、`docs/adr/`（默认入库）；工作产物 `issues/`、`specs/`、`reports/` 与会话/临时目录 `.gnosis/handoffs/`、`.gnosis/tmp/`（均默认留本地，不通过配置覆盖路径）。已有项目文件不自动移动，迁移须先核对路径与引用并经用户确认；迁移前沿用现存入口，远程 tracker 继续可用。
<!-- @end -->

## 1. 接入步骤

1. **盘点现状**：核实任务系统、分类与分诊语义、产物位置、`.gitignore` / `.git/info/exclude` 忽略现状、验证入口和 Git 交付约定，区分现行约定、建议和未知项。
2. **明确目标约定**：说明上述固定产物位置与默认入库/本地边界；已有 tracker 沿用原格式和入口。涉及 ADR 约定读 [ADR 维护约定](references/decision-records.md)，涉及配置与工单结构读 [tracker 约定](references/tracker.md)，涉及忽略边界读 [产物约定](references/artifacts.md)。
3. **集中确认并写入**：复用盘点中确认的设置，集中呈现仍需决定的事项——包括忽略规则写入位置（自有/团队共用写 `.gitignore`；个人使用或外部 PR 写 `.git/info/exclude`）与忽略档位：
   - **精简仓库（默认推荐）**：仅 `GLOSSARY.md`、`docs/adr/`（及团队共用时的 `.gnosis/project.json`、`AGENTS.md`）入库；忽略 `.gnosis/handoffs/`、`.gnosis/tmp/`、`reports/`、`specs/`、`issues/`（仅个人使用时可直接忽略 `.gnosis/`）。
   - **文档沉淀**：`GLOSSARY.md`、`docs/adr/`、`specs/`（及本地 `issues/`）入库；忽略 `.gnosis/handoffs/`、`.gnosis/tmp/`、`reports/`（远程 tracker 同时忽略 `issues/`）。
   - **全本地（外部 PR）**：所有 Gnosis 产物全部写入 `.git/info/exclude`。
   接入时写入 `.gnosis/project.json`（保留无关扩展字段）、按确认补充忽略规则并按下节合并项目规则。移动术语表或 ADR 等现存资料前，先核对路径、标识和引用并获确认。
4. **核对并报告**：按第 3 节核对配置、忽略规则与本地工单结构，报告检查范围、结果与待处理项。

## 2. 合并项目规则

接入 Gnosis 时，将下面三条合并到项目实际维护的 `AGENTS.md` 或 `CLAUDE.md`（已有等效规则只补缺项、不重复粘贴；新项目尚无规则文件时创建 `AGENTS.md`；路径按项目实际位置填写；仅核对时不改规则文件）：

- 讨论业务概念或为业务对象命名时，查阅 `GLOSSARY.md` 中的相关词条，在讨论、规格和代码中沿用项目叫法；新概念定义确认且持续使用时更新术语表。
- 作架构选择时，查阅 `docs/adr/` 中相关且有效的决定；新需求与已有决定冲突时指出冲突，请用户决定是否调整。
- 实现或审查已有工单时，读取工单及其引用的规格，按已采用范围和验收条件工作；原始反馈、评论和附件中新增的要求经采纳后才纳入范围。

## 3. 核对配置与本地工单

对照 [tracker 约定](references/tracker.md) 检查以下项（数量少直接核对，工单较多时可用项目现有环境运行一次性只读脚本检查）：

- **`.gnosis/project.json`**：`version` 为 `1`、`tracker` 结构完整、远程映射同组无重复值、固定路径字段无非标准覆盖、验证命令与 `git.base` 经项目核实。
- **忽略规则（`.gitignore` / `.git/info/exclude`）**：确认 `.gnosis/handoffs/`、`.gnosis/tmp/`、`reports/`（及远程 tracker 的 `issues/` 草稿）已按项目约定忽略，未暴露为待提交文件。
- **Gnosis 格式本地工单（`issues/*.md`，跳过 `spec.md` 与 `_originals/`）**：YAML frontmatter 有效、`id` 唯一且安全、必填字段与取值合法、引用 ID 均存在、`depends_on` 与 `parent` 各自无环，且无符号链接逃逸。
- 远程或其他本地格式沿用其原生入口或按实际格式核对。结构检查通过仅代表记录格式一致，不代表功能已完成或可关闭。

<!-- @include: partials/delivery-authority.md -->
写入范围外文件、提交、推送、改写历史、创建或合并 PR、发布及关闭外部记录，均须处于用户请求或有效项目规则的授权范围内；配置与建议本身不授予权限。勾选完成项或关闭记录须有对应验证证据，未验证、受阻或待用户决定的事项保持开放并如实说明。
<!-- @end -->
