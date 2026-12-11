---
term: TypeError
aliases: type error
builds_on: exception, data type
confused_with: ValueError
added: 2026-12-11
---

Raised when an operation gets a value of the wrong type, like adding a number to a string.

```python
"age: " + 5     # TypeError, because a str and an int can't be added
len(42)         # TypeError, because an int has no length
```

Read more: [W3Schools: Built-in Exceptions](https://www.w3schools.com/python/python_ref_exceptions.asp)
