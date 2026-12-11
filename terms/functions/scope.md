---
term: scope
aliases: variable scope, namespace
builds_on: variables, function
added: 2026-12-11
---

The part of a program where a name can be used. Names made inside a function are [[local variable|local]] to it; names made at the top level of a file are [[global variable|global]].

```python
x = "global"

def f():
    y = "local"
    print(x, y)     # global local: f can read both

f()
print(y)            # NameError, because y only exists inside f
```

Read more: [W3Schools: Scope](https://www.w3schools.com/python/python_scope.asp) · [CS Circles 11B: Variable Scope](https://cscircles.cemc.uwaterloo.ca/11b-how-functions-work/) · [Python tutorial 9.2: Scopes](https://docs.python.org/3/tutorial/classes.html#python-scopes-and-namespaces)
