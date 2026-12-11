---
term: linear search
aliases: sequential search
builds_on: algorithm, loop
confused_with: binary search
added: 2026-12-11
---

Checking items one by one from the start until you find the one you want. Works on any list, sorted or not, in O(n) time.

```python
def find(items, target):
    for i, item in enumerate(items):
        if item == target:
            return i      # found: its index
    return -1             # not found

find([5, 8, 2], 2)        # 2
```

Read more: [W3Schools: Linear Search](https://www.w3schools.com/python/python_dsa_linearsearch.asp) · [PracticePython 20: Element Search](https://practicepython.org/exercise/2014/11/11/20-element-search.html)
