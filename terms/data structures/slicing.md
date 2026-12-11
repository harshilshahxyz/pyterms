---
term: slicing
aliases: slice, slices
builds_on: index
added: 2026-12-11
---

Taking part of a [[sequence]] with `[start:stop:step]`. You get a new string or list, and the item at stop is never included.

```python
s = "python"
s[0:2]       # 'py'
s[2:]        # 'thon': from index 2 to the end
s[:-1]       # 'pytho': everything but the last
s[::-1]      # 'nohtyp': a step of -1 walks backwards
```

Slices never raise an IndexError: parts that are out of range are just left out.

Read more: [W3Schools: Slicing Strings](https://www.w3schools.com/python/python_strings_slicing.asp) · [Python tutorial 3.1.2: Text](https://docs.python.org/3/tutorial/introduction.html#text)
