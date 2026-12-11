---
term: inheritance
aliases: subclass, parent class, child class, superclass
builds_on: class
added: 2026-12-11
---

Making a new class based on an existing one. The child class gets all of the parent's methods, and can add new ones or replace some.

```python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "..."

class Cat(Animal):             # Cat inherits from Animal
    def speak(self):           # replaces the parent's version
        return self.name + " says meow"

Cat("Tom").speak()             # 'Tom says meow'
```

Read more: [Python tutorial 9.5: Inheritance](https://docs.python.org/3/tutorial/classes.html#inheritance) · [W3Schools: Inheritance](https://www.w3schools.com/python/python_inheritance.asp)
