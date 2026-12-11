---
term: sequence
aliases: sequences
builds_on: iterable
added: 2026-12-11
---

An ordered collection you can [[index]] and slice: strings, lists, tuples and ranges.

```python
for s in ["abc", [1, 2, 3], (1, 2, 3), range(3)]:
    print(len(s), s[0], s[-1])    # each one has a length, a first and a last item
```

Sets and dictionaries hold several values too, but they aren't sequences: they have no positions.

Read more: [Python tutorial 5.3: Tuples and sequences](https://docs.python.org/3/tutorial/datastructures.html#tuples-and-sequences) · [Python from Scratch 9: Sequences](https://open.cs.uwaterloo.ca/python-from-scratch/9/)
