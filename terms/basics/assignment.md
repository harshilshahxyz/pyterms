---
term: assignment
aliases: assignment operator, assign
builds_on: variables
confused_with: comparison operators
added: 2026-12-11
---

Giving a name a value with `=`. Python works out the right side first, then makes the name on the left refer to the result.

```python
x = 4          # x refers to 4
x = x + 1      # right side first: 4 + 1, then x refers to 5
a, b = 1, 2    # two names at once
```

`=` means "make this name refer to", not "is equal to". To compare, use `==` ([[comparison operators]]).

Read more: [CS Circles 1: Variables](https://cscircles.cemc.uwaterloo.ca/1-variables/) · [W3Schools: Assign Multiple Values](https://www.w3schools.com/python/python_variables_multiple.asp)
