---
name: uncertain-result
description: Resolve a printer timeout or a crash after a request left the queue.
---

# Printer timeout after submission

An accepted request can lose its response. A failed request can look identical.
Silence alone cannot distinguish those histories.

**Decision — RECONCILE.** Keep the original reservation. Search the printer
for the same reference and compare the exact artwork version and copy count.
A delayed index can return zero results. An empty search leaves the line on
hold, even if a new paid event arrives.

If the provider cannot give a definitive answer, escalate with the original
reference, attempt time and last known status. Never send a second job from
this state. This conservative procedure can leave an order waiting for manual
review when the first attempt failed before transmission.
