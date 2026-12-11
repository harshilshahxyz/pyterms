---
term: assert
aliases: AssertionError
builds_on: condition, exception
added: 2026-12-07
---

assert is a Python keyword used to check whether a condition is true.

If the condition is True, the program continues.
If the condition is False, Python raises an AssertionError, with your message if you gave one.

```python
x = 3
assert x > 5, "x must be greater than 5"   # AssertionError: x must be greater than 5
```
