---
term: function call
aliases: invoke
builds_on: function
added: 2026-12-11
---

Running a function by writing its name followed by brackets, with any [[argument|arguments]] inside.

```python
def double(n):
    return n * 2

double(5)      # a call: gives 10
double         # no brackets: the function itself, not run
```

Read more: [CS Circles 2: Functions](https://cscircles.cemc.uwaterloo.ca/2-functions/)
