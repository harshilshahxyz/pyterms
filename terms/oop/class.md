---
term: class
confused_with: object
added: 2026-12-05
---

A blueprint for making [[object|objects]]: it says what data each one holds and what it can do.

```python
class Dog:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return self.name + " says woof"

rex = Dog("Rex")            # make an object from the class
print(rex.speak())          # Rex says woof
```

The class is written once, and you can make as many objects from it as you like, each with its own data. Every [[data type]] in Python, including `int` and `str`, is a class.
