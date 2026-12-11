---
term: identifier
aliases: variable name, naming rules, case sensitive
builds_on: variables
added: 2026-12-11
---

The name you give to a variable, function or class. It can use letters, digits and _, can't start with a digit, and can't be a [[keyword]].

```python
total_price = 5    # fine: lowercase_with_underscores is the Python style
_count = 0         # fine
2nd_place = 1      # SyntaxError, because it starts with a digit
```

Capitals matter: `name`, `Name` and `NAME` are three different identifiers.

Read more: [W3Schools: Variable Names](https://www.w3schools.com/python/python_variables_names.asp) · [CS Circles 11A: Lower Case](https://cscircles.cemc.uwaterloo.ca/11a-lower-case/)
