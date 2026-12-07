# Gnosis skills

Gnosis 是我基于开源与闭源技能做的个人定制工程技能库，按日常软件开发流程整理为 **5 类 20 个技能**。所有技能均**零运行时依赖、无跨技能硬依赖**，可按需单独安装或自由组合。

灵感与来源参考：
- [mattpocock/skills](https://github.com/mattpocock/skills)
- [Humanizer](https://github.com/blader/humanizer)

非常感谢 Matt Pocock、Siqi Chen 以及原项目的贡献者们。

## 安装

```sh
npx skills add syntaxHighlight/gnosis --list
npx skills add syntaxHighlight/gnosis --skill clean-workspace present-report --agent codex
```

## 技能（20 个）

| 分类 | 技能 |
| --- | --- |
| [项目接入](skills/setup/) | `setup-project`、`discover-workflow` |
| [规划与设计](skills/planning/) | `triage`、`grill-me`、`domain-modeling`、`research`、`prototype`、`codebase-design`、`to-spec` |
| [执行与审查](skills/execution/) | `implement`、`tdd`、`diagnosing-bugs`、`code-review` |
| [维护与收尾](skills/maintenance/) | `maintain-tasks`、`handoff`、`clean-workspace`、`maintain-docs`、`improve-skills` |
| [表达与呈现](skills/presentation/) | `present-report`、`humanizer` |

- `setup-project` 建立统一的 Gnosis 项目约定与规则入口：本地任务固定在 `issues/`，规格在 `specs/`，报告在 `reports/`，术语表为 `GLOSSARY.md`，ADR 在 `docs/adr/`；已有项目与远程 tracker 可沿用原入口。
- `discover-workflow` 按目标、阶段与缺失信息编排多阶段研发链路并推荐下一步技能。

## 开发与校验

公共指令按两层抽象维护在 `shared/`，由构建脚本（纯 Node 内置模块，零第三方依赖）在开发期同步分发：

- `shared/partials/`：高频必经短规则，通过 `<!-- @include: partials/<name>.md -->` 在构建期**原地内联**进目标 `SKILL.md` 与参考文档，避免模型运行时反复多跳读取。
- `shared/references/`：低频分支深度规范，按引用关系复制到各技能包内 `references/`，并自动清理不再引用的旧副本。

修改 `shared/` 或技能后运行构建与全库静态检查（同步一致性、断链、孤儿副本、frontmatter 命名、禁用技能内外链与跨技能文件硬耦合、索引完整性）：

```sh
npm run build
npm test
```

职责划分与验收场景见 [设计说明](docs/design.md)。

## 来源与许可

本项目采用 [MIT 许可证](LICENSE)。

- [mattpocock/skills](https://github.com/mattpocock/skills)：© 2026 Matt Pocock，[MIT](licenses/mattpocock-skills-MIT.txt)。
- [Humanizer](https://github.com/blader/humanizer)：© 2025 Siqi Chen，[MIT](licenses/humanizer-MIT.txt)。

单独再分发技能时，请随副本保留适用的版权声明和许可文本。
