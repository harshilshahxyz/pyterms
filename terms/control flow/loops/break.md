---
term: break
builds_on: loop
confused_with: continue
added: 2026-12-07
---
Leaves the [[loop]] straight away, even if there are items left.

```python
for n in range(10):
    if n == 3:
        break
    print(n)    # 0, 1, 2
```
