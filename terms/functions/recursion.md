---
term: recursion
aliases: recursive, recursive function
builds_on: function
added: 2026-12-11
---

When a function solves a problem by calling itself on a smaller version of it, until it reaches a [[base case]] simple enough to answer directly.

```python
def countdown(n):
    if n == 0:             # base case: stop here
        print("liftoff")
        return
    print(n)
    countdown(n - 1)       # the same problem, one smaller

countdown(3)               # 3, 2, 1, liftoff
```

Without a base case it never stops, and Python gives up with a RecursionError.

Read more: [CS Circles 16: Recursion](https://cscircles.cemc.uwaterloo.ca/16-recursion/) · [Python from Scratch 13: Recursion](https://open.cs.uwaterloo.ca/python-from-scratch/13/) · [W3Schools: Recursion](https://www.w3schools.com/python/python_recursion.asp)
