# Which release did we verify? / 究竟验了哪一版？

Compare saved Stage attempts, one review decision and one environment's service records. The report does not contact a host, read files named in the records, or deploy anything. Use only redacted input.

在仓库根目录使用 Node 26.11.1–26.x，无需密钥、依赖安装或联网。下列命令依次读取虚构案例、公开版本记录和离线检查。

```sh
node examples/release-evidence/report.mjs examples/release-evidence/example.json
node examples/release-evidence/report.mjs examples/release-evidence/fundlix-1.4.4.json
node --test examples/release-evidence/review.test.mjs
```

## Start with the fictional case / 从模拟记录开始

[Task 1.1 and the decision](history.md) trace two failures and a retry in [example.json](example.json). Look at each service after the accepted check. 同一制品修正挂载后通过了预发检查。线上每个服务仍要各自核对。

| Service | Expected status | Follow-up / 下一步 |
| --- | --- | --- |
| web | match | Check the user-facing export. 另验用户导出结果。 |
| worker | different-revision | Compare its active revision with the target. 核对进程实际版本。 |
| scheduler | not-observed | Obtain a scheduler receipt. 查定时服务自身的记录。 |

Try changing only the target digest. The commit still matches but the old artifact no longer supports the decision. Set the age limit to 179 seconds to see the web receipt become stale. 只改目标制品摘要，旧复核记录随即失去对应关系。把有效期改成 179 秒，Web 记录会显示过期。

## Public case / 公开案例

The Fundlix [preflight note](https://github.com/hpoenixf/fundlix/blob/c55ab4798396b3fd8a3c59ba65ee8d707aefda84/docs/handoffs/v1.4.4-release-preflight.md) and [1.4.4 release](https://github.com/hpoenixf/fundlix/releases/tag/v1.4.4) both report 9 of 10. [This transcription](fundlix-1.4.4.json) keeps the earlier revision separate. The final revision matches the release candidate, but the selected sources supply no paired artifact digest or process observations. The time window and service list are illustrative. No release verdict is inferred from a score.

两次预发同为 9/10。旧记录属于另一提交，正式候选记录缺少可核对的制品摘要。三个服务均显示未观察，只表示这里选取的资料不足以判断实际运行版本。此示例未访问生产环境。

## Input contract / 输入约定

- Schema 1 compares a single project. Supply a 40-character lowercase commit, a 64-character lowercase SHA-256 digest or explicit null, and a source reference for each identity. Use the reviewed candidate revision throughout. 统一使用候选提交号，摘要未知填 null。
- Preserve all Stage attempts with unique IDs. Supply pass, fail or unrated independently of the score. A decision is null or names a run, reviewer, reason and accept/hold verdict. A linked hold remains a hold. 失败记录保留，决定必须指向具体尝试。
- Provide one snapshot per environment. Use UTC timestamps to the second, a positive age limit, unique expected service names and at most one observation per service. Missing observations are allowed. Duplicate, future and cross-environment records invalidate the input. 时间以输入的 asOf 为准，每个环境单独核对。
- Exit 0 means the comparison ran, even with mismatches. Invalid input exits 1. Sources, completeness, freshness policy and supplied digests require independent verification. This tool never authorizes a release. 比对成功只说明输入可处理，不能据此放行。
