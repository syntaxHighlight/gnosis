---
name: setup-project
description: 为项目建立统一 Gnosis 约定（任务、规格、报告、术语表和 ADR 的固定位置），并校验项目配置与本地工单；用于接入新项目，或检查 `.gnosis/project.json` 与 `issues/`。
---

# 项目接入

先检查项目现有 `AGENTS.md` / `CLAUDE.md`、工单说明、术语与 ADR、`issues/`、`.scratch/` 和 `.gnosis/project.json`。按用户请求建立项目约定或校验指定范围。普通分析可直接沿用项目现有规则。

## 接入步骤

1. 盘点任务系统、分类与分诊语义、产物位置、验证入口和 Git 交付约定。读取实际记录，标明未知项。
2. 给出目标约定。Gnosis 项目产物固定为本地任务 `issues/`、术语表 `GLOSSARY.md`、ADR `docs/adr/`、规格 `specs/` 和报告 `reports/`，不通过配置覆盖。已有 tracker 沿用原格式和入口。涉及 ADR 约定时，读取 [ADR 维护约定](references/decision-records.md)。
3. 复用已确认的设置，集中呈现仍需用户决定的事项。按授权写入配置与发现入口。移动术语表或 ADR 等现存资料前，先查路径、标识和引用，经确认再处理。
4. 运行下文的校验，报告结果和待处理项。按需局部更新 `AGENTS.md` / `CLAUDE.md` 中的发现入口。

## 配置与校验

配置示例、字段说明与状态语义详见 [tracker 约定](references/tracker.md)。完整接入时写入 `.gnosis/project.json` 作为统一发现入口，保留与本次接入无关的扩展字段；旧项目和单项分析可以暂时缺少配置。

### 配置与记录校验

按下文“本地工具的运行环境”准备环境后，**在本技能目录执行** `node scripts/tracker.mjs config <项目根绝对路径>` 校验配置。对 Gnosis 格式的本地记录运行 `node scripts/tracker.mjs check <项目根绝对路径>`。命令校验配置，扫描项目根 `issues/` 中的 Markdown 工单，跳过 `spec.md` 和 `_originals/`，检查唯一 ID、字段格式、引用、依赖环与父子归属环。没有配置时也可检查本地工单。

远程 tracker 用原生工具验证。检查远程 tracker 的本地副本时，在 `check` 命令中显式传入 `--tracker issues`。沿用其他本地格式时，使用其校验入口或按实际格式人工核对。CLI 输出 JSON，退出码 `0` 表示通过，`1` 表示存在错误。

请求是否缺信息、适合代理执行或需要人工判断由 `triage` 判断；`to-spec` 负责拆分，`maintain-tasks` 负责维护任务记录；本工具只校验 YAML 和配置。勾选工单/spec 的完成项或设为 `done` 前，须有对应验收证据，结构校验通过不代表功能完成。

## 本地工具的运行环境

运行校验时由代理准备 Node.js 20+ 和 npm。在本技能目录检查 `yaml` 是否已按锁文件安装。已就绪则直接使用，缺失或版本不匹配时，在该目录运行 `npm ci --ignore-scripts`，再用 `node scripts/tracker.mjs --help` 确认工具可运行。

准备过程遵循当前环境的写入和联网权限。缺少 Node.js、目录不可写或安装失败时，说明具体阻碍，不自行安装系统运行时，未执行的检查不报告为通过；配置和文档工作可继续。
