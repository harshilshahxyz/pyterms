---
term: class
aliases: classes
builds_on: object
confused_with: instance
added: 2026-12-11
---

A blueprint for a new kind of object: it says what data each object holds and what it can do.

```python
class Dog:
    def __init__(self, name):
        self.name = name                 # data each dog holds

    def speak(self):                     # something each dog can do
        return self.name + " says woof"

rex = Dog("Rex")                         # make an object from the class
rex.speak()                              # 'Rex says woof'
```

Read more: [Python tutorial 9.3: A first look at classes](https://docs.python.org/3/tutorial/classes.html#a-first-look-at-classes) · [W3Schools: Classes/Objects](https://www.w3schools.com/python/python_classes.asp) · [Python from Scratch 11: Objects](https://open.cs.uwaterloo.ca/python-from-scratch/11/)
