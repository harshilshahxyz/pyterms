---
term: condition
aliases: conditions, boolean expression
builds_on: boolean, expression
added: 2026-12-11
---

An expression that Python treats as True or False to decide what to do next, in an if or a while.

```python
x = 4
x > 3                  # True
x % 2 == 0 and x < 10  # True
if x:                  # any value works: 0 counts as False, other numbers as True
    print("not zero")
```

Read more: [Python tutorial 5.7: More on conditions](https://docs.python.org/3/tutorial/datastructures.html#more-on-conditions) · [Python from Scratch 5: Booleans](https://open.cs.uwaterloo.ca/python-from-scratch/5/)
