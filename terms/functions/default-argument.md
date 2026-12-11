---
term: default argument
aliases: default parameter, default value
builds_on: parameter
added: 2026-12-11
---

A parameter given a value in the def line, so callers can leave it out.

```python
def greet(name, greeting="Hello"):
    return f"{greeting}, {name}"

greet("Ada")          # 'Hello, Ada'
greet("Ada", "Hi")    # 'Hi, Ada'
```

Don't use a list or dictionary as a default: the same one is shared between calls. Use None and make a new one inside.

Read more: [Python tutorial 4.9.1: Default arguments](https://docs.python.org/3/tutorial/controlflow.html#default-argument-values)
