---
term: conditional expression
aliases: ternary operator, shorthand if, inline if
builds_on: if statement, expression
added: 2026-12-11
---

An if/else squeezed into one expression: `value_if_true if condition else value_if_false`.

```python
age = 20
label = "adult" if age >= 18 else "minor"    # 'adult'
```

Good for picking between two values. Use a normal [[if statement]] for anything longer.

Read more: [W3Schools: Shorthand If](https://www.w3schools.com/python/python_if_shorthand.asp)
