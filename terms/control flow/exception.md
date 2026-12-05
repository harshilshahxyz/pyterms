---
term: exception
aliases: error
confused_with: syntax error
added: 2026-12-05
---

Python's signal that something went wrong while the program was running.

```python
try:
    number = int("forty")       # cannot be turned into a number
except ValueError:
    print("That is not a number")
```

When an exception is raised, Python stops what it was doing and looks for an `except` block that handles that kind of problem. If there is none, the program ends and prints a traceback showing where it happened. Common ones are `ValueError`, `TypeError`, `KeyError`, `IndexError` and `ZeroDivisionError`.
