---
term: sorting
aliases: sort, sorted
builds_on: algorithm, list
added: 2026-12-11
---

Putting items in order. list.sort() sorts a list [[in place]]; sorted() gives back a new sorted list from any iterable.

```python
nums = [3, 1, 2]
sorted(nums)                          # [1, 2, 3], and nums is unchanged
nums.sort(reverse=True)               # nums is now [3, 2, 1]
sorted(["bb", "a", "ccc"], key=len)   # ['a', 'bb', 'ccc']: by length
```

Python's sort takes O(n log n) time.

Read more: [W3Schools: Sort Lists](https://www.w3schools.com/python/python_lists_sort.asp)
