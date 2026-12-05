---
term: if statement
aliases: conditional
builds_on: boolean, indentation
added: 2026-12-05
---

Code that runs only when a condition is true.

```python
age = 16
if age >= 18:
    print("adult")
elif age >= 13:
    print("teen")       # this one runs
else:
    print("child")
```

Python checks the conditions from the top, runs the first block whose condition is true and skips the rest. `elif` and `else` are optional. The condition can be any [[expression]] that reads as a [[boolean]].
