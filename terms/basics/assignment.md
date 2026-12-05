---
term: assignment
builds_on: value
confused_with: equality
added: 2026-12-05
---

Giving a name to a [[value]] with a single `=`.

```python
x = 5               # assignment: x now refers to 5
y = x * 2           # the right side is worked out first, then named
print(x == 5)       # True. Two equals signs ask a question instead
```

Read `=` as "becomes" or "now refers to", not "equals". The right-hand side is always worked out first, which is why `x = x + 1` makes sense. Asking whether two things are equal is `==`.
