---
term: *args and **kwargs
aliases: *args, **kwargs
builds_on: argument, keyword argument
added: 2026-12-11
---

`*args` collects any number of extra positional arguments into a tuple; `**kwargs` collects extra keyword arguments into a dictionary.

```python
def show(*args, **kwargs):
    print(args, kwargs)

show(1, 2, color="red")    # (1, 2) {'color': 'red'}
```

The names args and kwargs are only a habit. The `*` and `**` do the work.

Read more: [W3Schools: *args / **kwargs](https://www.w3schools.com/python/python_args_kwargs.asp) · [Python tutorial 4.9.4: Arbitrary argument lists](https://docs.python.org/3/tutorial/controlflow.html#arbitrary-argument-lists)
