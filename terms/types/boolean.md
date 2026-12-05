---
term: boolean
aliases: bool
builds_on: data type
added: 2026-12-05
---

A [[value]] that is either `True` or `False`.

```python
age = 20
print(age >= 18)                # True   comparisons produce booleans
print(age >= 18 and age < 21)   # True
print(not True)                 # False
print(bool(""), bool("hi"))     # False True
```

Booleans are what an [[if statement]] and a [[while loop]] test. Other values can stand in for them: `0`, `""`, empty collections and [[None]] count as false, and almost everything else counts as true.
