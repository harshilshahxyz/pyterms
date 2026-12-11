---
term: binary search
aliases: bisection
builds_on: algorithm, index
confused_with: linear search
added: 2026-12-11
---

Finding a value in a sorted list by checking the middle and throwing away the half it can't be in, again and again. O(log n): a million sorted items take at most 20 checks.

```python
def binary_search(items, target):
    lo, hi = 0, len(items) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            lo = mid + 1      # it must be in the right half
        else:
            hi = mid - 1      # it must be in the left half
    return -1

binary_search([1, 3, 5, 7, 9], 7)    # 3
```

Read more: [W3Schools: Binary Search](https://www.w3schools.com/python/python_dsa_binarysearch.asp) · [PracticePython 20: Element Search](https://practicepython.org/exercise/2014/11/11/20-element-search.html)
