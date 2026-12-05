---
term: range
builds_on: integer
added: 2026-12-05
---

A sequence of whole numbers produced on demand, used mostly to repeat something a set number of times.

```python
print(list(range(5)))           # [0, 1, 2, 3, 4]
print(list(range(2, 6)))        # [2, 3, 4, 5]
print(list(range(0, 10, 3)))    # [0, 3, 6, 9]
for n in range(3):
    print("go", n)
```

Like a [[slice]], it starts at the first number and stops before the last. The numbers are not built until they are needed, so `range(1_000_000)` costs almost no memory.
