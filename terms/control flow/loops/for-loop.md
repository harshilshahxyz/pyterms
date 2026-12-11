---
term: for loop
aliases: for statement
builds_on: loop, iterable
confused_with: while loop
added: 2026-12-11
---

Runs its [[loop body]] once for each item in an [[iterable]], giving the [[loop variable]] the next item each time.

```python
for fruit in ["apple", "pear"]:
    print(fruit)              # apple, then pear

for n in range(3):            # repeat 3 times
    print(n)                  # 0, 1, 2
```

Use a for loop when you know what to go through; use a [[while loop]] when you only know when to stop.

Read more: [Python tutorial 4.2: for](https://docs.python.org/3/tutorial/controlflow.html#for-statements) · [W3Schools: For Loops](https://www.w3schools.com/python/python_for_loops.asp) · [Python from Scratch 10: Iteration using for](https://open.cs.uwaterloo.ca/python-from-scratch/10/)
