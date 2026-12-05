---
term: index
aliases: indexing
confused_with: slice
added: 2026-12-05
---

The position number of an item in a [[string]], [[list]] or [[tuple]], counted from 0.

```python
letters = ["a", "b", "c", "d"]
print(letters[0])       # a   the first item
print(letters[2])       # c
print(letters[-1])      # d   negative numbers count from the end
```

The first item is at index 0, so the last one is at `len(letters) - 1`. Asking for a position that does not exist raises an `IndexError`.
