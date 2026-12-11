---
term: raise
aliases: raise statement, throw
builds_on: exception
added: 2026-12-11
---

Makes an exception happen on purpose, to stop when something is wrong.

```python
def set_age(age):
    if age < 0:
        raise ValueError("age can't be negative")
    return age

set_age(-1)    # ValueError: age can't be negative
```

Read more: [Python tutorial 8.4: Raising exceptions](https://docs.python.org/3/tutorial/errors.html#raising-exceptions)
