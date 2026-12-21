---
name: first-dispatch
description: Decide if a new print line can make its first submission.
---

# Fresh print request

Use this rule only when a paid, active line has its complete set of checked
assets and no prior send attempt. The shop, order and line together identify
a book. Two personalizations in one basket are two separate lines. A delivery
event ID identifies a notification, so it cannot identify a book.

**Decision — RESERVE.** Atomically record one reservation per line and bind the
artwork version and number of copies to it. Only the writer that wins this
reservation may make the first submission. Persist the attempt before the
network call. Concurrent workers that lost the reservation must re-read it.

If the process stops after reservation, reconcile before trying to send.
A missing local response cannot tell you whether paper is already in motion.
