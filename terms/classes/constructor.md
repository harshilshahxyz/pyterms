---
term: constructor
aliases: initializer
builds_on: class, object, method
confused_with: __new__
added: 2026-12-05
---

The method that runs automatically when you create an [[object]] from a [[class]], giving the new object its starting values.

```python
class Dog:
    def __init__(self, name):
        self.name = name      # runs once for each new Dog

rex = Dog("Rex")              # calling the class runs the constructor
print(rex.name)               # Rex
```

In Python the constructor is the [[method]] named `__init__`. You never call it by name: writing `Dog("Rex")` builds the object, then hands it to `__init__` as `self` along with the [[argument|arguments]] you gave.

Strictly speaking, `__new__` creates the object and `__init__` only fills it in, but in everyday use "constructor" means `__init__`.
