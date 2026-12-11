---
term: identity operators
aliases: is operator, is not operator
builds_on: reference
confused_with: comparison operators
added: 2026-12-11
---

is and is not check whether two names refer to the very same object, not just equal values.

```python
a = [1, 2]
b = [1, 2]
c = a
a == b      # True: same values
a is b      # False: two separate lists
a is c      # True: c is another name for a
x = None
x is None   # True: the usual way to check for None
```

Read more: [W3Schools: Identity Operators](https://www.w3schools.com/python/python_operators_identity.asp) · [CS Circles 17: Is](https://cscircles.cemc.uwaterloo.ca/17-is/)
