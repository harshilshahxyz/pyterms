---
term: base case
aliases: base cases
builds_on: recursion
added: 2026-12-11
---

The simplest version of a problem: the one a recursive function answers straight away instead of calling itself again.

```python
def factorial(n):
    if n <= 1:                    # base case
        return 1
    return n * factorial(n - 1)   # recursive case

factorial(5)                      # 120
```

Read more: [CS Circles 16: Recursion](https://cscircles.cemc.uwaterloo.ca/16-recursion/)
