---
term: zip()
aliases: zip
builds_on: for loop
added: 2026-12-11
---

Walks through several iterables side by side, giving one item from each at a time.

```python
names = ["ana", "raj"]
ages = [20, 22]
for name, age in zip(names, ages):
    print(name, age)     # ana 20, then raj 22
```

It stops at the end of the shortest one.

Read more: [Python tutorial 5.6: Looping techniques](https://docs.python.org/3/tutorial/datastructures.html#looping-techniques)
