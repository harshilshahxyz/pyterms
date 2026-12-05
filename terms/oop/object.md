---
term: object
aliases: instance
builds_on: class
confused_with: class
added: 2026-12-05
---

One particular thing made from a [[class]], with its own data.

```python
class Dog:
    def __init__(self, name):
        self.name = name

rex = Dog("Rex")
fido = Dog("Fido")              # two separate objects of the same class
print(rex.name, fido.name)      # Rex Fido
print(isinstance(rex, Dog))     # True
```

If the class is the blueprint, the object is the house built from it. "Instance" means the same thing: `rex` is an instance of `Dog`. In Python every [[value]] is an object, including numbers and strings.
