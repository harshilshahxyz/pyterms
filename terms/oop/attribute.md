---
term: attribute
builds_on: object
confused_with: method, variable
added: 2026-12-05
---

A [[value]] that belongs to an [[object]], reached with a dot.

```python
class Dog:
    def __init__(self, name, age):
        self.name = name        # set two attributes
        self.age = age

rex = Dog("Rex", 3)
print(rex.name)             # Rex
rex.age = 4                 # attributes can be changed
print(rex.age)              # 4
```

Attributes are the data an object carries around. A [[method]] is also reached with a dot, but it is something the object can do, so it is followed by parentheses.
