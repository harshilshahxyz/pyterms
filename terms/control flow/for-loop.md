---
term: for loop
builds_on: loop, iterable
confused_with: while loop
added: 2026-12-05
---

A [[loop]] that runs once for each item in a collection.

```python
for fruit in ["apple", "banana", "cherry"]:
    print(fruit)

for n in range(3):          # 0, 1, 2
    print(n)
```

The [[variable]] after `for` takes each item in turn. Anything you can loop over this way is called an [[iterable]]: a [[list]], a [[string]], a [[dictionary]], a [[range]]. Use a for loop when you know what you are going through, and a [[while loop]] when you only know when to stop.
