---
term: elif
aliases: else if
builds_on: if statement
added: 2026-12-11
---

Short for "else if": another condition, checked only when every condition above it was False.

```python
score = 72
if score >= 90:
    grade = "A"
elif score >= 70:
    grade = "B"      # this one runs, and the rest are skipped
elif score >= 50:
    grade = "C"
else:
    grade = "F"
```

Python checks from the top and runs only the first branch whose condition is True.

Read more: [W3Schools: Elif](https://www.w3schools.com/python/python_if_elif.asp) · [Python from Scratch 6: Branching](https://open.cs.uwaterloo.ca/python-from-scratch/6/)
