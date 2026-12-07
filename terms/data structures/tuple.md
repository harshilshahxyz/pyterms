---
term: tuple
builds_on: data type
confused_with: list
met_in: W3Schools: Python Data Types
added: 2026-12-07
---

Like a [[list]], but it can't be changed after you make it. Written with round brackets.

```python
point = (3, 4)
point[0]        # 3
point[0] = 9    # TypeError
```

Use one for values that belong together and shouldn't change, like coordinates.
