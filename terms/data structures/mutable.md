---
term: mutable
aliases: mutability, mutation
builds_on: data type
confused_with: immutable
added: 2026-12-11
---

A value that can be changed after it's made. Lists, dictionaries and sets are mutable.

```python
nums = [1, 2]
nums.append(3)    # the same list, now [1, 2, 3]
nums[0] = 9       # [9, 2, 3]
```

Because the list itself changes, every name that refers to it sees the change ([[reference]]).

Read more: [Python from Scratch 9: Sequences](https://open.cs.uwaterloo.ca/python-from-scratch/9/)
