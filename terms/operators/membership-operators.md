---
term: membership operators
aliases: in operator, not in operator
builds_on: operator
added: 2026-12-11
---

in and not in check whether a value is inside a collection or a string.

```python
3 in [1, 2, 3]          # True
"py" in "python"        # True: works on parts of strings
"ana" in {"ana": 20}    # True: checks a dictionary's keys
4 not in [1, 2, 3]      # True
```

On a [[list]], in checks the items one by one. On a [[set]] or [[dictionary]] it's fast however big they get.

Read more: [W3Schools: Membership Operators](https://www.w3schools.com/python/python_operators_membership.asp)
