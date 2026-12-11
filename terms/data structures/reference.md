---
term: reference
aliases: references, aliasing
builds_on: variables, mutable
added: 2026-12-11
---

A variable doesn't hold a value inside it; it points at an object. Two names can point at the same object.

```python
a = [1, 2]
b = a          # b refers to the same list
b.append(3)
a              # [1, 2, 3]: a sees the change too
c = a.copy()   # a new list, so changes to c leave a alone
```

Read more: [Python tutorial 9.1: Names and objects](https://docs.python.org/3/tutorial/classes.html#a-word-about-names-and-objects) · [W3Schools: Copy Lists](https://www.w3schools.com/python/python_lists_copy.asp) · [CS Circles 17: Is](https://cscircles.cemc.uwaterloo.ca/17-is/)
