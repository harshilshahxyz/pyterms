---
term: AttributeError
aliases: attribute error
builds_on: exception, attribute
added: 2026-12-11
---

Raised when you ask an object for an attribute or method it doesn't have.

```python
nums = [1, 2]
nums.push(3)         # AttributeError, because lists have append, not push
"hi".append("!")     # AttributeError, because strings have no append
```

Read more: [W3Schools: Built-in Exceptions](https://www.w3schools.com/python/python_ref_exceptions.asp)
