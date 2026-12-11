---
term: logical operators
aliases: boolean operators, and operator, or operator, not operator
builds_on: boolean, comparison operators
added: 2026-12-11
---

and, or and not combine or flip [[boolean]] values.

```python
age = 20
age > 18 and age < 65    # True: both sides must be True
age < 5 or age > 18      # True: at least one side is True
not age > 18             # False: flips the result
```

and stops at the first False and or stops at the first True, so the rest isn't even checked.

Read more: [W3Schools: Logical Operators](https://www.w3schools.com/python/python_operators_logical.asp) · [CS Circles 9: Else, And, Or, Not](https://cscircles.cemc.uwaterloo.ca/9-else-and-or-not/)
