---
term: index
aliases: indexing, indices, zero-based indexing, position
builds_on: sequence
added: 2026-12-11
---

The position number of an item in a [[sequence]]. Counting starts at 0, and negative numbers count from the end.

```python
letters = ["a", "b", "c"]
letters[0]     # 'a': the first item
letters[2]     # 'c'
letters[-1]    # 'c': the last item
letters[3]     # IndexError, because the last index is 2
```

A list of n items has indexes 0 to n - 1.

Read more: [W3Schools: Access List Items](https://www.w3schools.com/python/python_lists_access.asp) · [Python tutorial 3.1.2: Text](https://docs.python.org/3/tutorial/introduction.html#text)
