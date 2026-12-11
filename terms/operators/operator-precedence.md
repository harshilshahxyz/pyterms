---
term: operator precedence
aliases: order of operations, precedence
builds_on: operator
added: 2026-12-11
---

The order Python works out a mixed expression in: brackets first, then `**`, then `* / // %`, then `+ -`, then comparisons, then not, and, or.

```python
2 + 3 * 4       # 14, not 20: * goes before +
(2 + 3) * 4     # 20: brackets first
-2 ** 2         # -4: ** goes before the minus sign
```

When in doubt, add brackets. They cost nothing and make the order obvious.

Read more: [W3Schools: Operator Precedence](https://www.w3schools.com/python/python_operators_precedence.asp)
