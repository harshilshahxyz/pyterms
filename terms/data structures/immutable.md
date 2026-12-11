---
term: immutable
aliases: immutability
builds_on: data type
confused_with: mutable
added: 2026-12-11
---

A value that can't be changed after it's made. Numbers, strings, tuples, booleans and None are immutable.

```python
s = "hi"
s.upper()     # 'HI' is a new string
s             # still 'hi'
s[0] = "H"    # TypeError, because a string can't be changed
s = "Hi"      # fine: s now refers to a different string
```

Operations on immutable values give back new values. To keep one, assign it.

Read more: [Python from Scratch 9: Sequences](https://open.cs.uwaterloo.ca/python-from-scratch/9/)
