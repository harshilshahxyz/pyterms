---
term: instance
aliases: instances
builds_on: class, object
confused_with: class
added: 2026-12-11
---

One object made from a [[class]]. The class is the blueprint; each instance is a separate thing built from it.

```python
class Dog:
    def __init__(self, name):
        self.name = name

a = Dog("Rex")
b = Dog("Fido")        # two instances of Dog
a.name, b.name         # ('Rex', 'Fido')
isinstance(a, Dog)     # True
```

Read more: [Python tutorial 9.3: A first look at classes](https://docs.python.org/3/tutorial/classes.html#a-first-look-at-classes)
