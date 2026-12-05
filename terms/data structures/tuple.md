---
term: tuple
builds_on: data type, index
confused_with: list
added: 2026-12-05
---

An ordered collection of [[value|values]] that cannot be changed once made, written in parentheses.

```python
point = (3, 4)
x, y = point            # unpack into two variables
print(x + y)            # 7
print(point[0])         # 3
# point[0] = 9          # TypeError: tuples cannot be changed
```

Use a tuple for a fixed group of things that belong together, such as coordinates or one row of data, and a [[list]] for a collection that grows and shrinks. A tuple with one item needs a trailing comma: `(3,)`.
