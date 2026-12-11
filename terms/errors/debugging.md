---
term: debugging
aliases: debug
builds_on: bug
added: 2026-12-11
---

Finding and fixing [[bug|bugs]]. Make the bug happen every time, print the values that matter, compare them with what you expected, and narrow down the first line where they go wrong.

```python
def average(nums):
    total = sum(nums)
    print("total:", total, "count:", len(nums))   # a debugging print
    return total / len(nums)
```

Take debugging prints out once the bug is fixed.

Read more: [CS Circles 6D: Debug](https://cscircles.cemc.uwaterloo.ca/6d-design/) · [Python from Scratch 7: Building better programs](https://open.cs.uwaterloo.ca/python-from-scratch/7/)
