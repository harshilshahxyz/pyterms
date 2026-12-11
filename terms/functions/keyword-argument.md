---
term: keyword argument
aliases: keyword arguments, kwarg, named argument
builds_on: argument, parameter
added: 2026-12-11
---

An argument passed by naming its parameter, name=value, so the order no longer matters.

```python
def box(width, height):
    return width * height

box(height=2, width=5)       # 10
print("a", "b", sep=", ")    # a, b: sep is a keyword argument
```

Plain (positional) arguments must come before keyword ones.

Read more: [Python tutorial 4.9.2: Keyword arguments](https://docs.python.org/3/tutorial/controlflow.html#keyword-arguments)
