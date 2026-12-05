---
term: method
builds_on: function, class, object
confused_with: function
added: 2026-12-05
---

A [[function]] that belongs to an [[object]] and is called through it with a dot.

```python
name = "ada"
print(name.upper())         # ADA   upper is a method of strings

class Counter:
    def __init__(self):
        self.count = 0

    def add(self):          # a method you define yourself
        self.count += 1

c = Counter()
c.add()
print(c.count)              # 1
```

A method is defined inside a [[class]] and automatically receives the object it was called on as its first [[parameter]], named [[self]]. `len(name)` is a function call; `name.upper()` is a method call.
