---
term: string
aliases: str
builds_on: data type
added: 2026-12-05
---

A piece of text: a sequence of characters written between quotes.

```python
name = "Ada"
print(name + " Lovelace")   # Ada Lovelace   + joins strings
print(len(name))            # 3              number of characters
print(name[0])              # A              characters are numbered from 0
print(name.upper())         # ADA            a method that returns a new string
```

Single and double quotes mean the same thing. Strings cannot be changed in place: methods such as `.upper()` leave the original alone and hand back a new string. `"7"` is a string, not a number, until you [[casting|cast]] it.
