---
term: unpacking
aliases: tuple unpacking, multiple assignment, swap
builds_on: tuple, assignment
added: 2026-12-11
---

Taking the items of a sequence and putting them into several variables at once.

```python
x, y = (3, 4)            # x is 3, y is 4
a, b = 1, 2
a, b = b, a              # swap: now a is 2 and b is 1
first, *rest = [1, 2, 3] # first is 1, rest is [2, 3]
```

The number of names must match the number of items, unless one of them has a *.

Read more: [W3Schools: Unpack Tuples](https://www.w3schools.com/python/python_tuples_unpack.asp)
