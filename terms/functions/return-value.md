---
term: return value
aliases: return statement
builds_on: function
confused_with: print()
added: 2026-12-11
---

What a function gives back to whoever called it, using return. A function with no return gives back [[None]].

```python
def add(a, b):
    return a + b        # ends the function and hands back the result

total = add(2, 3)       # total is 5

def shout(s):
    print(s.upper())    # shows text, returns nothing

result = shout("hi")    # prints HI, and result is None
```

Read more: [Python from Scratch 4: Creating functions](https://open.cs.uwaterloo.ca/python-from-scratch/4/) · [CS Circles 10: def](https://cscircles.cemc.uwaterloo.ca/10-def/)
