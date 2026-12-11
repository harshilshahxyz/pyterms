---
term: in place
aliases: in-place
builds_on: mutable
added: 2026-12-11
---

Changing an object itself instead of making a new one. list.sort() sorts in place; sorted() makes a new list.

```python
a = [3, 1, 2]
a.sort()                # in place: a is now [1, 2, 3]
b = sorted([3, 1, 2])   # a new list
x = a.sort()            # x is None: in-place methods return None
```

Read more: [W3Schools: Sort Lists](https://www.w3schools.com/python/python_lists_sort.asp)
