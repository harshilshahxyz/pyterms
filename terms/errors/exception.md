---
term: exception
aliases: error
confused_with: SyntaxError
added: 2026-12-11
---

An error that happens while a program runs. Python stops and prints a [[traceback]], unless your code catches it with [[try and except]].

```python
10 / 0         # ZeroDivisionError
int("ten")     # ValueError
[1, 2][5]      # IndexError
```

Each kind of problem has its own type, such as [[TypeError]] or [[KeyError]]. A [[SyntaxError]] is different: it stops the file before anything runs.

Read more: [Python tutorial 8.2: Exceptions](https://docs.python.org/3/tutorial/errors.html#exceptions) · [CS Circles 1E: Errors](https://cscircles.cemc.uwaterloo.ca/1e-errors/) · [W3Schools: Built-in Exceptions](https://www.w3schools.com/python/python_ref_exceptions.asp)
