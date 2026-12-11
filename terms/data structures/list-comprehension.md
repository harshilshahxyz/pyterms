---
term: list comprehension
aliases: comprehension, list comprehensions
builds_on: for loop, list
added: 2026-12-11
---

A one-line way to build a list from another iterable: [expression for item in iterable if condition].

```python
nums = [1, 2, 3, 4]
[n * n for n in nums]             # [1, 4, 9, 16]
[n for n in nums if n % 2 == 0]   # [2, 4]
[c.upper() for c in "hi"]         # ['H', 'I']
```

It does the same job as a [[for loop]] that appends to an empty list.

Read more: [Python tutorial 5.1.3: List comprehensions](https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions) · [W3Schools: List Comprehension](https://www.w3schools.com/python/python_lists_comprehension.asp) · [PracticePython 7: List Comprehensions](https://practicepython.org/exercise/2014/03/19/07-list-comprehensions.html)
