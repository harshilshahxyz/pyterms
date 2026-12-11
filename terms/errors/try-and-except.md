---
term: try and except
aliases: try/except, try except, try finally, exception handling
builds_on: exception
added: 2026-12-11
---

Put code that might fail under try. If a matching exception happens, Python jumps to the except block instead of crashing.

```python
text = "abc"
try:
    n = int(text)
except ValueError:
    print("not a number")    # runs
    n = 0
finally:
    print("checked")         # finally runs either way
```

Read more: [Python tutorial 8.3: Handling exceptions](https://docs.python.org/3/tutorial/errors.html#handling-exceptions) · [W3Schools: Try...Except](https://www.w3schools.com/python/python_try_except.asp) · [PracticePython 40: Error Checking](https://practicepython.org/exercise/2022/07/17/40-error-checking.html)
