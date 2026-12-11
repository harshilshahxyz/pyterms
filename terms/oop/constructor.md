---
term: constructor
aliases: __init__, initializer, init
builds_on: class, method
added: 2026-12-11
---

The `__init__` method: Python runs it automatically when you make a new object, to give it its starting attributes.

```python
class Account:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance

acct = Account("Ada")     # runs __init__ with owner="Ada"
acct.balance              # 0
```

Strictly, `__init__` sets up an object that `__new__` has already created, but in everyday Python it is the constructor.

Read more: [W3Schools: __init__ Method](https://www.w3schools.com/python/python_class_init.asp) · [Python tutorial 9.3: A first look at classes](https://docs.python.org/3/tutorial/classes.html#a-first-look-at-classes)
