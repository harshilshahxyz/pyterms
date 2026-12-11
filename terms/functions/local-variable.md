---
term: local variable
aliases: local, local variables
builds_on: scope
confused_with: global variable
added: 2026-12-11
---

A variable created inside a function. It exists only while that call runs, and code outside can't see it.

```python
def count_up():
    n = 0        # local: a fresh n on every call
    n += 1
    return n

count_up()       # 1
count_up()       # 1 again
```

Read more: [CS Circles 11B: Variable Scope](https://cscircles.cemc.uwaterloo.ca/11b-how-functions-work/)
