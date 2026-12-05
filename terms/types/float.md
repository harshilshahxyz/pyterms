---
term: float
aliases: floating point number
builds_on: data type
confused_with: integer
added: 2026-12-05
---

A number with a decimal point, such as `3.14` or `2.0`.

```python
print(7 / 2)                 # 3.5
print(0.1 + 0.2)             # 0.30000000000000004
print(round(0.1 + 0.2, 2))   # 0.3
```

Floats are stored in binary with limited precision, so some decimals cannot be held exactly. That is why `0.1 + 0.2` comes out very slightly off. Avoid comparing floats with `==` when they come from arithmetic; round them or check that they are close.
