---
term: ValueError
aliases: value error
builds_on: exception
confused_with: TypeError
added: 2026-12-11
---

Raised when a value has the right type but can't be used, like turning "hello" into a number.

```python
int("hello")       # ValueError, because "hello" isn't a whole number
[1, 2].remove(5)   # ValueError, because 5 isn't in the list
```

Read more: [W3Schools: Built-in Exceptions](https://www.w3schools.com/python/python_ref_exceptions.asp)
