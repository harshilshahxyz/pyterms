---
term: scope
builds_on: variable, function
added: 2026-12-05
---

The part of a program where a [[variable]] name can be used.

```python
message = "outside"         # global: visible everywhere in the file

def show():
    message = "inside"      # local: a separate variable that exists only in here
    print(message)

show()                      # inside
print(message)              # outside
```

Names created inside a [[function]] are local to it and disappear when it returns. Code inside a function can read a global variable, but assigning to that name creates a new local one unless you declare it `global`.
