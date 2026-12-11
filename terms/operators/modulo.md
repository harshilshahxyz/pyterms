---
term: modulo
aliases: %, remainder, mod
builds_on: arithmetic operators
confused_with: floor division
added: 2026-12-11
---

The remainder after dividing, written `%`. Handy for checking even or odd, or every nth item.

```python
7 % 2      # 1: 7 is 3 twos plus 1
8 % 2      # 0: even numbers leave nothing over
n = 14
if n % 2 == 0:
    print("even")
```

Read more: [PracticePython 2: Odd Or Even](https://practicepython.org/exercise/2014/02/05/02-odd-or-even.html)
