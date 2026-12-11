---
term: accumulator
aliases: running total, accumulator pattern, counter
builds_on: loop, augmented assignment
added: 2026-12-11
---

A variable you set before a loop and update on every round, to build up an answer.

```python
total = 0                 # start
for n in [4, 7, 1]:
    total += n            # update
print(total)              # 12

count = 0
for ch in "banana":
    if ch == "a":
        count += 1
print(count)              # 3
```

Read more: [Python from Scratch 10: Iteration using for](https://open.cs.uwaterloo.ca/python-from-scratch/10/)
