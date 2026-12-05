---
term: None
aliases: NoneType, null
builds_on: data type
added: 2026-12-05
---

Python's [[value]] for "nothing here".

```python
def greet(name):
    print("Hi", name)       # prints, but returns nothing

result = greet("Ada")
print(result)               # None
print(result is None)       # True   test for it with "is"
```

A [[function]] that has no `return` gives back `None`. It is not the same as `0`, `False` or an empty [[string]]: those are values, while `None` means there is no value at all. Other languages call it null.
