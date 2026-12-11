---
term: key
aliases: keys, key-value pair, dictionary key
builds_on: dictionary
added: 2026-12-11
---

The label you look up a value by in a [[dictionary]]. Each key appears once, and it must be [[immutable]]: a string, number or tuple, not a list.

```python
ages = {"ana": 20, "raj": 22}
ages["raj"]           # 22
list(ages.keys())     # ['ana', 'raj']
ages.get("kim", 0)    # 0: get gives a default instead of an error
ages["kim"]           # KeyError, because there is no key "kim"
```

Read more: [W3Schools: Access Dictionary Items](https://www.w3schools.com/python/python_dictionaries_access.asp)
