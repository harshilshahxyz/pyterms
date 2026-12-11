---
term: algorithm
aliases: algorithms
added: 2026-12-11
---

A precise, step-by-step method for solving a problem, clear enough that a computer (or a person) can follow it without guessing.

```python
# find the largest number
nums = [4, 9, 2]
best = nums[0]          # 1. assume the first one is the largest
for n in nums:          # 2. look at each number
    if n > best:        # 3. if it beats the best so far,
        best = n        # 4. remember it
best                    # 9
```

Read more: [W3Schools: Python DSA](https://www.w3schools.com/python/python_dsa.asp)
