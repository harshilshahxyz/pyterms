---
term: inheritance
builds_on: class, method, constructor
added: 2026-12-05
---

Making a new [[class]] that starts with everything an existing class has, then adds or changes things.

```python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return self.name + " makes a sound"

class Dog(Animal):          # Dog inherits from Animal
    def speak(self):        # replace one method
        return self.name + " says woof"

print(Dog("Rex").speak())   # Rex says woof
```

`Dog` gets `__init__` from `Animal` for free and overrides `speak`. The original is called the parent or base class, the new one the child or subclass. Inside the child, `super()` reaches the parent's version of a method.
