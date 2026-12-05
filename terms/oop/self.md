---
term: self
builds_on: method, object
added: 2026-12-05
---

The name a [[method]] uses for the [[object]] it was called on.

```python
class Dog:
    def __init__(self, name):
        self.name = name        # store the name on this particular dog

    def speak(self):
        return self.name + " says woof"

rex = Dog("Rex")
print(rex.speak())          # Rex says woof   Python passes rex in as self
```

You write `self` as the first [[parameter]] of every method but never pass it yourself: `rex.speak()` is turned into `Dog.speak(rex)`. The word is only a convention, though everyone follows it.
