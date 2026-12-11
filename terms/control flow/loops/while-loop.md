---
term: while loop
aliases: while statement
builds_on: loop, condition
confused_with: for loop
added: 2026-12-11
---

Repeats its body as long as a [[condition]] stays True. The condition is checked before every round.

```python
n = 3
while n > 0:
    print(n)      # 3, 2, 1
    n -= 1        # without this the loop never ends
print("liftoff")
```

Use one when you don't know in advance how many rounds you need, like asking until the user types a valid number.

Read more: [W3Schools: While Loops](https://www.w3schools.com/python/python_while_loops.asp) · [Python from Scratch 8: Iteration using while](https://open.cs.uwaterloo.ca/python-from-scratch/8/) · [CS Circles 7C: Loops](https://cscircles.cemc.uwaterloo.ca/7c-loops/)
