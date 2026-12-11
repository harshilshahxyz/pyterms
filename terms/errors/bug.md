---
term: bug
aliases: bugs
added: 2026-12-11
---

A mistake in a program that makes it give wrong answers, crash, or both.

```python
def average(nums):
    return sum(nums) / 2     # bug: only right when there are two numbers

average([2, 4])        # 3.0: looks fine
average([2, 4, 6])     # 6.0: wrong, should be 4.0
```

Some bugs crash with an [[exception]]. The sneakier ones run fine and give wrong answers.

Read more: [CS Circles 6D: Debug](https://cscircles.cemc.uwaterloo.ca/6d-design/)
