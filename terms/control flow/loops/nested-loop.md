---
term: nested loop
builds_on: loop
added: 2026-12-07
---
A [[loop]] inside another loop. The inner loop runs all the way through for every iteration of the outer one.

```python
for row in range(2):
    for col in range(3):
        print(row, col)   # runs 2 × 3 = 6 times
```

Two nested loops over the same list of n items take about n² steps: that's the slow first version of Two Sum.
