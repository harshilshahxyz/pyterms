---
term: dictionary
aliases: dict
builds_on: data type
confused_with: list, set
added: 2026-12-05
---

A collection that stores [[value|values]] under keys, so you look things up by name instead of by position.

```python
ages = {"Ada": 36, "Alan": 41}
print(ages["Ada"])          # 36
ages["Grace"] = 85          # add a new key
print("Alan" in ages)       # True   "in" checks the keys
for name, age in ages.items():
    print(name, age)
```

Each key appears once and maps to one value. Asking for a key that is not there raises a `KeyError`; `ages.get("Bob")` returns [[None]] instead.
