---
term: string methods
aliases: string method, str methods
builds_on: string, method
added: 2026-12-11
---

The [[method|methods]] every string has. Strings can't be changed, so each one gives back a new string (or another value) and leaves the original alone.

```python
s = "  Hello World  "
s.strip()                  # 'Hello World'
s.lower()                  # '  hello world  '
s.replace("World", "Py")   # '  Hello Py  '
"a,b,c".split(",")         # ['a', 'b', 'c']
"-".join(["a", "b"])       # 'a-b'
s.strip().startswith("He") # True
```

Read more: [W3Schools: String Methods](https://www.w3schools.com/python/python_strings_methods.asp) · [CS Circles 14: Methods](https://cscircles.cemc.uwaterloo.ca/14-methods/)
