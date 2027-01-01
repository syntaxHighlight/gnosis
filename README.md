# Gnosis skills

Gnosis 是我基于开源与闭源技能做的个人定制工程技能库，按日常软件开发流程整理为 **5 类 22 个技能**。所有技能均**零运行时依赖、无跨技能硬依赖**，可按需单独安装或自由组合。

灵感与来源参考：
- [mattpocock/skills](https://github.com/mattpocock/skills)
- [Humanizer](https://github.com/blader/humanizer)

非常感谢 Matt Pocock、Siqi Chen 以及原项目的贡献者们。

## 安装

```sh
npx skills add syntaxHighlight/gnosis --list
npx skills add syntaxHighlight/gnosis --skill clean-workspace present-report --agent codex
```

## 技能（22 个）

| 分类 | 技能 |
| --- | --- |
| [项目接入](skills/setup/) | `setup-project`、`discover-workflow` |
| [规划与设计](skills/planning/) | `triage`、`grill-me`、`domain-modeling`、`research`、`prototype`、`codebase-design`、`to-spec` |
| [执行与审查](skills/execution/) | `implement`、`tdd`、`diagnosing-bugs`、`code-review`、`refactor`、`optimize` |
| [维护与收尾](skills/maintenance/) | `maintain-tasks`、`handoff`、`clean-workspace`、`maintain-docs`、`improve-skills` |
| [表达与呈现](skills/presentation/) | `present-report`、`humanizer` |

- `setup-project` 建立统一的 Gnosis 项目约定、规则入口与忽略边界：长期知识 `GLOSSARY.md`、`docs/adr/` 默认入库；工作产物 `issues/`、`specs/`、`reports/` 与会话/临时目录 `.gnosis/handoffs/`、`.gnosis/tmp/` 默认留本地（按协作场景写入 `.gitignore` 或 `.git/info/exclude`）；已有项目与远程 tracker 可沿用原入口。
- `discover-workflow` 按目标、阶段与缺失信息编排多阶段研发链路并推荐下一步技能。

## 开发与校验

公共指令按两层抽象维护在 `shared/`，由构建脚本（纯 Node 内置模块，零第三方依赖）在开发期同步分发：

- `shared/partials/`：高频必经短规则，通过 `<!-- @include: partials/<name>.md -->` 在构建期**原地内联**进目标 `SKILL.md` 与参考文档，避免模型运行时反复多跳读取。
- `shared/references/`：低频分支深度规范，按引用关系复制到各技能包内 `references/`，并自动清理不再引用的旧副本。

首次克隆后在仓库根目录启用 Git 钩子（需要 Node.js 20 或更高版本）。如果已有自定义钩子，请先合并现有配置。

```sh
git config --local core.hooksPath .githooks
```

日常只需暂存要提交的源码并正常提交。

- 提交前，钩子在临时目录中构建并校验暂存快照，将生成差异加入同一次提交。生成目标有未暂存改动时会中止，请核对后重试。
- 推送到 `main` 前，钩子校验即将推送的版本。校验失败时，修复后重新提交。
- GitHub Actions 对推送和拉取请求运行 `Gnosis skill integrity`。要在远端阻止不合格的合并，请将这项检查设为 `main` 的必需检查并限制绕过。

手动生成用 `npm run build`，只校验用 `npm run check`。

职责划分与验收场景见 [设计说明](docs/design.md)。

## 来源与许可

本项目采用 [MIT 许可证](LICENSE)。

- [mattpocock/skills](https://github.com/mattpocock/skills)：© 2026 Matt Pocock，[MIT](licenses/mattpocock-skills-MIT.txt)。
- [Humanizer](https://github.com/blader/humanizer)：© 2025 Siqi Chen，[MIT](licenses/humanizer-MIT.txt)。

单独再分发技能时，请随副本保留适用的版权声明和许可文本。
