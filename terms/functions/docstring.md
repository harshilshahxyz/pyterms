---
term: docstring
aliases: docstrings, documentation string
builds_on: function, string
confused_with: comment
added: 2026-12-11
---

A string on the first line inside a function, class or module that says what it does. help() shows it.

```python
def area(r):
    """Return the area of a circle with radius r."""
    return 3.14159 * r ** 2

area.__doc__     # 'Return the area of a circle with radius r.'
```

Read more: [Python tutorial 4.9.7: Docstrings](https://docs.python.org/3/tutorial/controlflow.html#documentation-strings)
