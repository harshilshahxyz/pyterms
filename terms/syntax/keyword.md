---
term: keyword
aliases: keywords, reserved word
builds_on: syntax
added: 2026-12-11
---

A word Python reserves for its own grammar, such as if, for, def, return, True and None. You can't use one as a variable name.

```python
import keyword
print(keyword.kwlist)   # every keyword in your Python
class = 5               # SyntaxError, because class is a keyword
```

Read more: [W3Schools: Keywords](https://www.w3schools.com/python/python_ref_keywords.asp)
