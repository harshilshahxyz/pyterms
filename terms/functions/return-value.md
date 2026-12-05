---
term: return value
aliases: return
builds_on: function
confused_with: print
added: 2026-12-05
---

The [[value]] a [[function]] hands back to the code that called it.

```python
def add(a, b):
    return a + b        # hand the result back

total = add(2, 3)       # the call is replaced by its return value
print(total * 10)       # 50
```

`return` also ends the function on the spot. Returning is not the same as printing: `print` only shows something on the screen, while a returned value can be stored and used. A function with no `return` gives back [[None]].
