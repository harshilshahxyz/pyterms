---
term: IndexError
aliases: index error
builds_on: exception, index
added: 2026-12-11
---

Raised when you ask a list, tuple or string for a position that doesn't exist.

```python
nums = [10, 20, 30]
nums[3]       # IndexError, because the last index is 2
[].pop()      # IndexError, because there is nothing to pop
```

Read more: [W3Schools: Built-in Exceptions](https://www.w3schools.com/python/python_ref_exceptions.asp)
