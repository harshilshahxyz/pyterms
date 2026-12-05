---
term: iterable
confused_with: iterator
added: 2026-12-05
---

Anything you can go through one item at a time with a [[for loop]].

```python
for ch in "hi":                 # a string gives its characters
    print(ch)
for key in {"a": 1, "b": 2}:    # a dictionary gives its keys
    print(key)
print(sum([1, 2, 3]))           # 6   many functions accept any iterable
```

[[list|Lists]], [[tuple|tuples]], [[string|strings]], [[dictionary|dictionaries]], [[set|sets]] and a [[range]] are all iterable. A single number is not: `for x in 5` is an error.
