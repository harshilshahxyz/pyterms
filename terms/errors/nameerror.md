---
term: NameError
aliases: name error
builds_on: exception, variables
added: 2026-12-11
---

Raised when you use a name Python doesn't know: a typo, a variable used before it's assigned, or text that's missing its quotes.

```python
prnt("hi")      # NameError, because print is misspelled
print(hello)    # NameError, because without quotes hello is read as a variable
```

Read more: [CS Circles 1E: Errors](https://cscircles.cemc.uwaterloo.ca/1e-errors/)
