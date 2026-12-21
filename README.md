# Did the printer get the order?

A request times out. The printer might have accepted it and lost the response,
or it might have received nothing. In both cases the order screen looks the same.
Retrying immediately prints two copies in one of those worlds.

This [Knolo](https://github.com/HiveForensics-AI/knolo-core) example gives a
support agent a small, pinned runbook and a way to check which rule it found.
It then swaps **valid receipts** between incidents. The wrong recommendation
can carry a perfectly good receipt. The example checks the incident separately.

## Run the exercise

Use Node.js 20 or newer and npm. Installation fetches the locked dependencies.
After that, the exercise runs locally without an API key, model, network service
or real orders.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run demo
```

The tests cover every combination of three readiness flags, two histories
that produce the same timeout, and all 1,024 five-event sequences of four
lookup responses after one recorded attempt.

The demo rebuilds the Knowledge Image in a fresh home directory and compares
its bytes with [the published image](evidence/skills.v5). A second agent mounts
it using the read-only MCP server. For every row below it searches for a rule,
checks that the excerpt contains the action, exports a redacted receipt and
runs the CLI's verify and cite commands. It also replays each archived receipt
and compares its citation with the [saved outputs](evidence/report.json).

| Incident | Rule | Expected decision | Fixture |
| --- | --- | --- | --- |
| One illustration is missing | [Readiness](runbook/readiness/SKILL.md) | HOLD | [Receipt](evidence/intake.receipt.json) |
| Complete order, no attempt | [First dispatch](runbook/first-dispatch/SKILL.md) | RESERVE | [Receipt](evidence/ready.receipt.json) |
| Request timed out, lookup empty | [Uncertain result](runbook/uncertain-result/SKILL.md) | RECONCILE | [Receipt](evidence/timeout.receipt.json) |
| One job matches the original attempt | [Receipt match](runbook/receipt-match/SKILL.md) | ATTACH | [Receipt](evidence/found.receipt.json) |
| Same paid event after confirmation | [Already linked](runbook/already-linked/SKILL.md) | OBSERVE | [Receipt](evidence/replay.receipt.json) |
| Quantity changed after reservation | [Order conflict](runbook/order-conflict/SKILL.md) | ESCALATE | [Receipt](evidence/edit.receipt.json) |

## Reproduce one citation

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/timeout.receipt.json --pack evidence/skills.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/timeout.receipt.json --pack evidence/skills.v5
```

The saved timeout receipt is `qr_801795d6e10e47649eb012d3`. Its verification
returns `ok: true`, `decision: allow` and `integrity: record-and-replay`.
Fresh receipts have their own IDs and timestamps.

| Pin | Value |
| --- | --- |
| Image SHA-256 | `dc4d75dc7b61fc0472126b1c81fec43bbbc49362ce3c4ff1daf403cc758d41c5` |
| State root | `sha256-057d4a2e31aba38be672c4886c6c41cc5eedc7959891c3e23ea836efeff3bd5f` |
| Timeout bundle citation | `sha256-7fe811f55abb3d5c0dceb22f868640bc38a5211316c7348aa5446966ed2905d2` |

## What the checks mean

A receipt verifies the recorded query and access decision against the pinned
image. It cannot establish that a physical job exists, that the operator
picked the right incident or that an action is safe in another shop.

[The decision model](press.mjs) uses a snapshot of one line. An explicit
`null` reservation means a reliable lookup found no earlier attempt. An absent
field means the history is unknown. Only the first case can qualify for
reservation. In production, a separate system would have to make that write
atomic, enforce unique provider IDs, check current shop state, and resolve
inconclusive lookups. The model never contacts a printer. A hold can last
indefinitely when evidence is unavailable.

For each of the 30 off-diagonal pairs, [the demo](demo.mjs) rejects another
incident's genuine receipt. It also checks the correct receipt against the
wrong event. These checks depend on the explicit fixtures and expected actions.
There is no general-purpose verifier for natural-language answers here.

## Reuse

The six runbook entries, code and synthetic fixtures are original,
AI-assisted work under [Apache-2.0](LICENSE) for
[the Knolo challenge, Lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294).
The pack contains only the six public runbook files. Query text survives
caller redaction, so keep identifying details out of queries. In a separate
copy with no existing evidence directory, `node demo.mjs --write` creates a
new set of receipts. Review the outputs and refresh the published pins when
changing the runbook.
