---
term: casting
aliases: type casting, typecasting
builds_on: type, value, function
confused_with: type conversion, coercion
added: 2026-12-05
---

Turning a [[value]] of one [[type]] into the matching value of another type, such as the text `"42"` into the number `42`.

```python
age = int("42")          # str -> int     42
price = float("9.99")    # str -> float   9.99
label = str(7)           # int -> str     "7"
letters = list("abc")    # str -> list    ['a', 'b', 'c']

int("forty")             # ValueError: that text is not a number
```

You cast by calling the target type like a [[function]]: `int(...)`, `float(...)`, `str(...)`, `bool(...)`. The original value is left alone and a new one comes back.

Python never reinterprets a value in place the way C does, so "casting" here really means *type conversion*: building a new object of the other type. When Python converts for you without being asked, as in `1 + 2.5`, that is called *coercion*.
