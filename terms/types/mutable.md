---
term: mutable
aliases: mutability
added: 2026-12-05
---

Able to be changed in place after it is created.

```python
nums = [1, 2, 3]
nums.append(4)          # the same list is changed
print(nums)             # [1, 2, 3, 4]

word = "cat"
print(word.upper())     # CAT   a new string
print(word)             # cat   the original is untouched
```

[[list|Lists]], [[dictionary|dictionaries]] and [[set|sets]] are mutable. [[string|Strings]], numbers and [[tuple|tuples]] are the opposite, immutable: every "change" really builds a new value. It matters when two names refer to the same mutable value, because a change made through one name shows up through the other.
