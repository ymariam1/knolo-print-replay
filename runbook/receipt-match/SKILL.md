---
name: receipt-match
description: Recover a previously accepted book from a single verified lookup.
---

# Exact printer receipt

The original attempt has a durable line reservation. One returned job has a
stable provider identifier, the same shop, order and line, the same artwork
version and the same number of copies. There are no competing results.

**Decision — ATTACH.** Save the existing job identifier to this line in one
conditional write. Enforce uniqueness across lines. Continue reading status
from that job. Attaching evidence does not consume a new print slot.

Do not infer a match from a shared recipient, title or amount. Resolve a
different version, ambiguous response or reused job identifier with an operator.
A job acknowledgment does not establish shipment or delivery.
