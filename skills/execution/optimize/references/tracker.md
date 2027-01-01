# 任务追踪约定

先读取项目已有说明和实际任务记录。已有 tracker（包括 `.scratch/<feature>/spec.md` 或远程系统）沿用原格式、状态语义和入口。

<!-- @include: partials/gnosis-paths.md -->
Gnosis 统一产物路径固定为：长期知识 `GLOSSARY.md`、`docs/adr/`（默认入库）；工作产物 `issues/`、`specs/`、`reports/` 与会话/临时目录 `.gnosis/handoffs/`、`.gnosis/tmp/`（均默认留本地，不通过配置覆盖路径）。已有项目文件不自动移动，迁移须先核对路径与引用并经用户确认；迁移前沿用现存入口，远程 tracker 继续可用。
<!-- @end -->

## 项目配置（`.gnosis/project.json`）

配置可选，仅记录发现入口与偏好，不复制技能流程、也不授予访问或提交权限。配置缺失时可继续分析与对话交付；写入目的地有实质歧义时再询问。不要根据 Git remote 自动创建远程任务。团队共用 Gnosis 时 `.gnosis/project.json` 可入库，仅个人使用时写入 `.git/info/exclude` 留在本地；产物是否入库直接以 Git 追踪与忽略规则为准，不在配置中重复记录开关。

```json
{
  "version": 1,
  "mode": "gnosis",
  "tracker": { "type": "local" },
  "verification": { "commands": [] },
  "git": { "mode": "delivery", "base": "main" }
}
```

| 配置字段 | 约束说明 |
| --- | --- |
| `version` | 必填，固定为 `1` |
| `mode` | 可选，统一模式为 `gnosis` |
| `tracker` | 本地为 `{ "type": "local" }`；远程为 `{ "type": "remote", "provider", "project", "mapping?" }` |
| `tracker.mapping` | 远程可选映射 `status` / `category` / `triage` 到非空远程值；同组映射值不可重复，未映射值不猜测 |
| `verification.commands` | 可选，已核实的项目验证命令列表；空列表表示尚未记录入口 |
| `git` | 可选，`mode` 为 `delivery`（完整交付偏好）或 `manual`（按次授权），`base` 为已核实的基准分支 |

## 本地工单格式（`issues/*.md`）

每张工单为带 YAML frontmatter 的 Markdown（跳过 `spec.md` 与 `_originals/`）：

```yaml
---
id: task-001
title: 保存用户选择
status: todo
category: enhancement
triage: ready-for-agent
depends_on: []
parent: null
---
```

| 字段 | 要求与取值 | 语义说明 |
| --- | --- | --- |
| `id` | 必填，唯一安全字符串 | 稳定标识，改名或合并时保留历史引用 |
| `title` | 必填，非空字符串 | 简明概括交付目标 |
| `status` | 必填：`todo` \| `in-progress` \| `blocked` \| `done` \| `cancelled` | 执行状态，仅依据实际工作与验证证据变化 |
| `depends_on` | 必填，无重复工单 ID 列表 | 真实前置阻塞；依赖通常须 `done` 才满足，取消不自动解除下游依赖 |
| `parent` | 可选，工单 ID 或 `null` | 目标归属，不等同于前置依赖 |
| `category` | 可选：`bug` \| `enhancement` | 请求类别，独立于执行与分诊状态 |
| `triage` | 可选：`needs-triage` \| `needs-info` \| `ready-for-agent` \| `ready-for-human` \| `wontfix` | 信息就绪与处理决定；一次只保留单一值，更新远程标签时替换同组旧值 |

正文交代目标、必要上下文、可观察验收条件、验证入口与关键进展证据（按任务控制篇幅，不强制凑空栏目）。公共完成标准集中维护并引用，汇总列表只列每项独有条件。

## 读写、核对与关闭纪律

- **范围约束**：按指定工单或规格工作时，沿用其目标与验收条件；原始评论和附件中新增的要求，仅在被采纳或纳入当前请求后计入范围，其余保留为候选。
- **最小核对**：读取时只查当前任务与判断所需的关联记录；更新时核对本次变化影响的唯一 ID、引用可达、依赖无环与父子无环，不做无谓的全库审计。需要校验大量本地工单时，可按项目已有环境运行一次轻量核对命令，并如实报告检查范围。
- **证据关闭**：勾选 checkbox 或设为 `done` 前逐项对应验收证据，未验证项保持开放。子任务全部完成不自动使父任务或父规格 `done`，父目标须另行满足自身整体验收。`wontfix` 是分诊结论，是否转为 `cancelled` 须有授权决定。受阻时记录原因与解除条件，不得删依赖或改状态掩盖未完成工作。
