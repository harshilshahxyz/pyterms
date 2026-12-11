---
term: truthy and falsy
aliases: truthy, falsy, truthiness
builds_on: boolean, condition
added: 2026-12-11
---

Every value counts as True or False when used as a condition. The falsy ones are False, None, 0, 0.0 and empty collections like "", [] and {}; everything else is truthy.

```python
bool(0)        # False
bool("")       # False
bool([])       # False
bool("0")      # True: a string with something in it
items = []
if not items:
    print("the list is empty")
```

Read more: [Python tutorial 5.7: More on conditions](https://docs.python.org/3/tutorial/datastructures.html#more-on-conditions)
