---
term: string concatenation
aliases: concatenation, concatenate
builds_on: string
added: 2026-12-11
---

Joining strings end to end with `+`.

```python
"py" + "thon"        # 'python'
"ha" * 3             # 'hahaha'
"Age: " + str(30)    # 'Age: 30': numbers must be converted first
"Age: " + 30         # TypeError, because a str and an int can't be added
```

An [[f-string]] is usually easier: `f"Age: {age}"`.

Read more: [W3Schools: Concatenate Strings](https://www.w3schools.com/python/python_strings_concatenate.asp)
