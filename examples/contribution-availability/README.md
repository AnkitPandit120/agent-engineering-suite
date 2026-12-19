# Is this issue available? / 这张工单可以认领吗？

An empty assignee list can hide a claim in the comments or an active pull request. Compare all three signals before picking up work. This example reads a local snapshot for one repository and prints a report. It cannot assign issues, release claims, send comments or change pull requests.

从仓库根目录运行，使用 Node 26.11.1–26.x。只读本地 JSON。程序不会抓取 GitHub 或修改任何任务。

```sh
node examples/contribution-availability/report.mjs examples/contribution-availability/sample.json
node --test examples/contribution-availability/availability.test.mjs
```

| [Sample](sample.json) | Status | Interpretation / 如何处理 |
|---|---|---|
| 101 | available | No current claim, assignee or active PR. Recheck before starting. 动手前再查最新记录。 |
| 102 | active | The comment and PR agree even without an assignee. 无负责人但已有认领和 PR。 |
| 103 | confirm | The assignee and the claimant differ. Check with both. 负责人和认领人不同，先协调。 |
| 104 | handed-back | The claimant explicitly returned the work. Read the handoff before claiming. 先看交还范围。 |

## Prepare a snapshot / 准备快照

Use schemaVersion 1. Supply open issues from a single repository. Include current assignee names, relevant events in chronological order, and all open PRs implementing that scope. A passing reference to an issue in another PR does not imply a claim. Use consistent aliases in place of real names.

- Set complete to true only after checking the full scope, including comment and PR pagination. Otherwise set it to false. Use stale to flag a claim needing human follow-up. Neither age nor silence releases work.
- Map explicit claims to claim and full returns by the same participant to handback. Preserve the comment ID. Use unclear for partial returns or ambiguous text. No natural-language inference is performed.
- Include PR number and author for open work. An open PR without a corresponding active participant requires confirmation. Multiple participants also require confirmation. The output preserves the evidence and people to consult.
- Exit 0 means the snapshot was processed. A malformed snapshot exits 1. No status authorizes a merge or assignment.

同一仓库的开放工单每张一条。按先后顺序人工标注认领和交还，保留评论编号。部分交还、范围不清时填 unclear。核对全部评论、负责人及相关开放 PR 后才能标记 complete。长期没有回复只提醒维护者复核。该示例不自动判断时效，也不自动释放任务。
