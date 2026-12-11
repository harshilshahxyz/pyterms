---
term: big O notation
aliases: time complexity, complexity, O(n), space complexity, efficiency
builds_on: algorithm
added: 2026-12-11
---

A way of saying how the work a piece of code does grows as its input grows. O(1) stays the same however big the input is, O(n) grows in step with it, O(n²) grows with its square.

```python
nums = list(range(1000))
nums[500]         # O(1): one step, however long the list
500 in nums       # O(n): may check every item
for a in nums:    # O(n²): n rounds of n steps each
    for b in nums:
        pass
```

Each list operation in the Playground shows its time.

Read more: [CS Circles 18: Efficiency](https://cscircles.cemc.uwaterloo.ca/18-efficiency/)
