---
term: sum()
aliases: sum
builds_on: built-in function
added: 2026-12-11
---

A [[built-in function]] that adds up all the numbers in an iterable.

```python
sum([4, 7, 1])        # 12
sum(range(1, 11))     # 55
sum([0.1] * 10)       # 1.0: since Python 3.12, sum adds floats more carefully than a + loop
```

Read more: [W3Schools: Built-in Functions](https://www.w3schools.com/python/python_ref_functions.asp)
