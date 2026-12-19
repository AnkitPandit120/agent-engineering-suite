# Agent Engineering Suite · Roadmap / 研发路线图

[Discussion and tasks / 任务看板](https://github.com/hpoenixf/agent-engineering-suite/issues/3) · [Handoff exercise / 交接练习](docs/handoff.md) · [Contribute / 参与](CONTRIBUTING.md)

**Can a second developer continue the work without the first session's chat log?** Start with one local check, identify the active writer, then reconstruct the decision from the artifacts. Each module must still work independently.

**换一个人或 Agent，不看上一段聊天，能否接着做？** 先让新人独立跑通一次检查，再让接手者知道哪里有人在改、失败发生在哪一版、还需要谁来判断。三个目标可以分别验证。

## Baseline / 当前基线

Observed 2026-12-19 UTC at [3641b11](https://github.com/hpoenixf/agent-engineering-suite/tree/3641b11264356ae8609b6a8432611e485806a20b). Nine modules are available as [Skills and plugins](docs/installation.md). The [npm preview](docs/npm-preview.md) is a local Spec Flow tarball. The [existing handoff template](skills/aes-workflow/references/handoff.md) records decisions manually.

现有九个模块可以单独选择。npm 预览只打包 Spec Flow，交接依靠人填写。以下状态记录本次观察，负责人列表示负责验收的角色，具体认领以关联 PR 和 Issue 为准。

## Now / 当前优先

| ID · scope / 范围 | State · review owner / 验收角色 | Dependency and next step / 依赖与下一步 |
|---|---|---|
| [BL-101 · Local installation / 本地安装](https://github.com/hpoenixf/agent-engineering-suite/pull/2) | implementing · package maintainer / 打包维护者 | Review the preview matrix in #2 before changing compatibility guidance. 先复核已有 PR，完整构建的环境单独记录。 |
| [BL-102 · Shared files / 多人写入](https://github.com/hpoenixf/agent-engineering-suite/issues/4) | candidate · workflow maintainer / 工作流维护者 | Agree on declared scope and unknowns using the [exercise](docs/handoff.md). 先明确哪些文件有人在改，资料不足时保留未知。 |
| [BL-103 · Reviewed retry / 失败后复核](https://github.com/hpoenixf/agent-engineering-suite/issues/5) | candidate · Spec Flow and History maintainers / 证据与历史维护者 | Map a retry to the [sample task](skills/aes-spec-flow/toolkit/examples/changes/example/tasks.md). 先复用现有记录格式，保留两次观察。 |

BL-102 and BL-103 can start independently of BL-101 and of each other. 两个案例互不阻塞，也不用等 npm 发布。

### What would count as done? / 怎么验收？

- **BL-101** — In a clean directory, install the same local tarball on every claimed Node line. The installed command must find the intact example and identify task 1.1 when its artifact is missing. Record versions, archive digest, exit codes and limits. 同包跨版本复核，记录正反例和适用范围。
- **BL-102** — Two writers declare the same base and overlapping files. Identify the shared path and the work that can continue. Disjoint scopes and missing information must yield different recommendations. No automatic claims or locks. 能区分重叠、互不重叠、信息不足三种情况，明确哪部分可以继续。
- **BL-103** — A reviewer can find the failed attempt, the new revision, the replacement artifact and a separate decision. Presenting the old artifact must leave the new change awaiting review. 旧证据留档，不能拿它验收新版本。复核人应能追溯决定和理由。

## Next / 后续判断

Seek a short report from a contributor using a different repository. Record the module, environment, first failure and recovery, with permission and without private logs. Use that evidence to decide which module merits a second packaged entry point. Public npm distribution needs a separate release decision and the [release checklist](skills/aes-workflow/references/handoff.md).

下一步请其他项目的使用者记录首次遇到的障碍和解决办法。先看哪一个模块确有独立安装需求，再决定是否扩包。公开发布、自动认领、在线服务均未排期。

## Updating this plan / 维护方式

This file records status. Use [the backlog workflow](skills/aes-roadmap/references/backlog-workflow.md) for changes. In the same PR, append the date, owner role, previous and new states, reason, revision and evidence. Record any blocker and the next independent action. Acceptance needs the agreed spec, implementation, verification and history entry. Retain old evidence on reopening.

此文件记录阶段，Issue 留讨论和认领。改状态时在同一 PR 追加日期、负责人、新旧状态、原因、版本和证据。受阻时写清还能做什么。验收时对齐规格、实现、验证结果和历史记录，不能按评分或合并状态自动关单。

| Date / 日期 | Owner / 角色 | Record / 记录 |
|---|---|---|
| 2026-12-19 | Suite maintainers / 维护者 | Initial observation at 3641b11. [#2](https://github.com/hpoenixf/agent-engineering-suite/pull/2) contains implementation and outstanding review. [#4](https://github.com/hpoenixf/agent-engineering-suite/issues/4) and [#5](https://github.com/hpoenixf/agent-engineering-suite/issues/5) propose independent exercises. 首次记录，尚未验收。 |
