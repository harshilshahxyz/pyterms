---
term: enumerate()
aliases: enumerate
builds_on: for loop, index
added: 2026-12-11
---

Gives you each item together with its [[index]] while you loop.

```python
for i, fruit in enumerate(["apple", "pear"]):
    print(i, fruit)      # 0 apple, then 1 pear
```

Easier and safer than looping over range(len(items)).

Read more: [Python tutorial 5.6: Looping techniques](https://docs.python.org/3/tutorial/datastructures.html#looping-techniques)
