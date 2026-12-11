---
term: type conversion
aliases: casting, type casting, conversion
builds_on: data type
added: 2026-12-11
---

Turning a value of one type into another: int() makes an [[integer]], float() a [[float]], str() a [[string]].

```python
int("42")       # 42
float("3.5")    # 3.5
str(7)          # '7'
int(3.9)        # 3: cuts the decimals off, doesn't round
int("hello")    # ValueError, because "hello" isn't a number
```

Read more: [W3Schools: Casting](https://www.w3schools.com/python/python_casting.asp) · [CS Circles 4: Types](https://cscircles.cemc.uwaterloo.ca/4-types/)
