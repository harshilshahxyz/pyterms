---
term: KeyError
aliases: key error
builds_on: exception, key
added: 2026-12-11
---

Raised when you look up a dictionary key that isn't there.

```python
ages = {"ana": 20}
ages["raj"]         # KeyError: 'raj'
ages.get("raj")     # None: get avoids the error
"raj" in ages       # False: or check first
```

Read more: [W3Schools: Built-in Exceptions](https://www.w3schools.com/python/python_ref_exceptions.asp)
