---
term: argument
builds_on: function
confused_with: parameter
added: 2026-12-05
---

A [[value]] you pass to a [[function]] when you call it.

```python
def power(base, exponent):
    return base ** exponent

print(power(2, 3))                  # 8   matched by position
print(power(exponent=3, base=2))    # 8   matched by name
```

Arguments are matched to the function's [[parameter|parameters]] in order, or by name when you write `name=value`. The parameter is the name in the definition; the argument is the actual value in the call.
