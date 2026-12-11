---
term: stack
aliases: stacks, LIFO
builds_on: list
added: 2026-12-11
---

A collection where the last item added is the first one taken out (last in, first out), like a pile of plates. A Python list works as one.

```python
stack = []
stack.append("a")    # push
stack.append("b")
stack.pop()          # 'b': last in, first out
stack                # ['a']
```

append and pop at the end of a list are both O(1) ([[big O notation]]).

Read more: [Python tutorial 5.1.1: Lists as stacks](https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-stacks) · [W3Schools: Stacks](https://www.w3schools.com/python/python_dsa_stacks.asp)
