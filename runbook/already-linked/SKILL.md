---
name: already-linked
description: Recognize an unchanged replay after the printer job is linked.
---

# Duplicate paid event

The original provider job is already attached and the line, artwork and
quantity agree. A fresh notification can have a different event ID while
describing exactly the same order.

**Decision — OBSERVE.** Keep the stored job and follow its status. Do not
create a second job, send another confirmation or reset the production stage.
An order containing multiple lines still needs one independent check per line.

Check edits and cancellations before this shortcut. If evidence points to a
different provider job, flag the discrepancy instead of replacing the saved ID.
