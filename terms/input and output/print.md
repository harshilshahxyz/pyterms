---
term: print()
aliases: print
builds_on: built-in function
confused_with: return value
added: 2026-12-11
---

A [[built-in function]] that shows values on the screen. Give it several values and it puts a space between each.

```python
print("Hi")                    # Hi
print("a", 1, True)            # a 1 True
print("a", "b", sep="-")       # a-b
print("same line", end=" ")    # the next print carries on after a space
```

print shows a value but gives nothing back: its [[return value]] is None.

Read more: [W3Schools: Output](https://www.w3schools.com/python/python_output.asp) · [Python from Scratch 1: First steps](https://open.cs.uwaterloo.ca/python-from-scratch/1/)
