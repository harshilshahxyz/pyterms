---
term: function
builds_on: parameter, argument, return value
confused_with: method
added: 2026-12-05
---

A named block of code that you write once and then run whenever you need it by calling its name.

```python
def area(width, height):      # define it: width and height are parameters
    return width * height     # hand a result back to the caller

print(area(3, 4))             # call it: 3 and 4 are arguments, prints 12
```

`def` creates the function, and nothing inside it runs until it is called with parentheses. The inputs it expects are its [[parameter|parameters]], the actual values you pass in are [[argument|arguments]], and what it hands back is its [[return value]]. A function with no `return` gives back `None`.

A [[method]] is a function that belongs to an [[object]] and is called through it, as in `name.upper()`.
