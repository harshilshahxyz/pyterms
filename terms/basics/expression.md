---
term: expression
builds_on: value, operator
confused_with: statement
added: 2026-12-05
---

Any piece of code that produces a [[value]].

```python
3 + 4               # an expression: its value is 7
len("hello")        # an expression: its value is 5
total = 3 + 4       # a statement that contains the expression 3 + 4
```

If you could write it on the right-hand side of an `=`, it is an expression. Expressions nest inside bigger ones, as in `(3 + 4) * len("hi")`.
