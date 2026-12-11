---
term: traceback
aliases: stack trace, error message
builds_on: exception
added: 2026-12-11
---

The report Python prints when an exception isn't caught. It lists the lines that were running, and its last line names the error and what went wrong.

```
Traceback (most recent call last):
  File "main.py", line 4, in <module>
    print(nums[5])
IndexError: list index out of range
```

Read it from the bottom up: the last line says what went wrong, the lines above say where.

Read more: [CS Circles 1E: Errors](https://cscircles.cemc.uwaterloo.ca/1e-errors/)
