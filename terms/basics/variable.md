---
term: variable
builds_on: value, assignment
confused_with: value
added: 2026-12-05
---

A name that refers to a [[value]], so you can use the value again later.

```python
age = 30            # the name age now refers to 30
age = age + 1       # look up the value, add 1, point the name at the result
print(age)          # 31
```

A variable is created the first time you assign to it; there is nothing to declare beforehand. Think of it as a label, not a box: the same name can point at a number now and at text later, and two names can refer to the very same value.
