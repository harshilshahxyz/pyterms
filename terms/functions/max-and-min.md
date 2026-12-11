---
term: max() and min()
aliases: max, min, max(), min()
builds_on: built-in function
added: 2026-12-11
---

max gives the largest value and min the smallest, from several arguments or from one iterable.

```python
max(3, 9, 2)          # 9
min([4, 7, 1])        # 1
max("apple", "pear")  # 'pear': strings compare alphabetically
max([])               # ValueError, because an empty list has no largest item
```

Read more: [PracticePython 28: Max Of Three](https://practicepython.org/exercise/2016/03/27/28-max-of-three.html)
