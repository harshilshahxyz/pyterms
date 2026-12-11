---
term: self
aliases: self parameter
builds_on: method, class
added: 2026-12-11
---

The first parameter of every method: the object the method was called on. Python fills it in for you.

```python
class Counter:
    def __init__(self):
        self.count = 0

    def add(self):
        self.count += 1    # self is whichever counter add was called on

c = Counter()
c.add()                    # Python runs Counter.add(c)
c.count                    # 1
```

Read more: [W3Schools: self Parameter](https://www.w3schools.com/python/python_class_self.asp)
