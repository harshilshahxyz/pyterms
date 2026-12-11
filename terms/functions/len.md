---
term: len()
aliases: len, length
builds_on: built-in function
added: 2026-12-11
---

A [[built-in function]] that gives the number of items in a collection, or of characters in a string.

```python
len("hello")       # 5
len([1, 2, 3])     # 3
len({"a": 1})      # 1
len(5)             # TypeError, because a number has no length
```

Read more: [Python from Scratch 2: Built-in functions](https://open.cs.uwaterloo.ca/python-from-scratch/2/)
