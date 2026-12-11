---
term: global variable
aliases: global, globals
builds_on: scope
confused_with: local variable
added: 2026-12-11
---

A variable made at the top level of a file. Functions can read it, but to change it from inside one you must declare it global first.

```python
count = 0

def add_one():
    global count     # without this line, count += 1 raises an error
    count += 1

add_one()
count                # 1
```

Passing values in and returning results is usually clearer than changing globals.

Read more: [W3Schools: Global Variables](https://www.w3schools.com/python/python_variables_global.asp)
