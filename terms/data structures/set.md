---
term: set
builds_on: data type
confused_with: list, dictionary
added: 2026-12-05
---

A collection of unique [[value|values]] with no order.

```python
seen = {"a", "b", "a"}
print(len(seen))                    # 2   the duplicate is dropped
seen.add("c")
print("b" in seen)                  # True   membership checks are fast
print(sorted(set([3, 1, 3, 2])))    # [1, 2, 3]
```

Use a set to remove duplicates or to ask "have I seen this before?". It has no positions, so `seen[0]` does not work, and an empty set is written `set()` because `{}` is an empty [[dictionary]].
