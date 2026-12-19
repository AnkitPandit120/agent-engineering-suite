# Time to first review

Run this example with the fictional local export:

```sh
node examples/review-wait/report.mjs examples/review-wait/example.json
node --test examples/review-wait/report.test.mjs
```

The export is a JSON array. Each pull request has an `openedAt` timestamp
and a `reviews` array. Each event has a `kind`, an `actor` and a
`submittedAt` timestamp. Only events with kind `review` and actor `human`
count. The example makes no network requests.

Wait is elapsed wall-clock time from opening to the earliest human review.
Timestamps must include a timezone. Requests with a missing or invalid
opening time, or a human review time before opening or missing, count as
invalid. Requests with no human review count as unreviewed. Both groups are
excluded from the mean. The example reports one reviewed request with a
30-minute wait, one unreviewed request and one invalid request.
