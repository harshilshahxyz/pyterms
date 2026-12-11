---
term: dunder method
aliases: magic method, special method, dunder
builds_on: method, class
added: 2026-12-11
---

A method whose name starts and ends with two underscores, such as `__init__`, `__str__` or `__len__`. Python calls them for you when built-in syntax is used on your object.

```python
class Bag:
    def __init__(self, items):
        self.items = items

    def __len__(self):          # used by len()
        return len(self.items)

    def __str__(self):          # used by print() and str()
        return f"Bag of {len(self)}"

b = Bag(["pen", "key"])
len(b)                          # 2
print(b)                        # Bag of 2
```

Read more: [W3Schools: Magic Methods](https://www.w3schools.com/python/python_magic_methods.asp)
