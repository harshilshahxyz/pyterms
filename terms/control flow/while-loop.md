---
term: while loop
builds_on: loop, boolean
confused_with: for loop
added: 2026-12-05
---

A [[loop]] that keeps running as long as its condition stays true.

```python
n = 10
while n > 1:
    n = n // 2
    print(n)            # 5, then 2, then 1
```

The condition is checked before every round. Something inside the loop has to make it false eventually, otherwise the loop never ends. If that happens, Ctrl+C stops the program.
