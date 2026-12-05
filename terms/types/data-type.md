---
term: data type
aliases: type
builds_on: value
met_in: https://www.w3schools.com/python/python_datatypes.asp
added: 2026-12-05
---

The kind of [[value]] something is. It decides what you can do with the value, and `type()` tells you which kind a value is.

```python
print(type("hello"))    # <class 'str'>
print(type(7))          # <class 'int'>
print(type(3.14))       # <class 'float'>
```

Python's main built-in types:

- [[string|str]]: text in quotes, such as `"hello"`
- [[integer|int]]: a whole number, such as `7`
- [[float]]: a number with a decimal point, such as `3.14`
- [[boolean|bool]]: `True` or `False`
- [[list]]: an ordered collection you can change, `[1, 2, 3]`
- [[tuple]]: an ordered collection you can't change, `(1, 2, 3)`
- [[dictionary|dict]]: key–value pairs, `{"a": 1}`
- [[set]]: unique values with no order, `{1, 2, 3}`
- [[range]]: a sequence of numbers made on demand, `range(5)`
- [[None]]: "no value"
