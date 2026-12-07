---
term: continue
builds_on: loop
confused_with: break
added: 2026-12-07
---
Skips the rest of this [[iteration]] and jumps to the next one.

```python
for n in range(5):
    if n == 2:
        continue
    print(n)    # 0, 1, 3, 4
```
