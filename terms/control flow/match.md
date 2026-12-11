---
term: match
aliases: match statement, match case, switch
builds_on: if statement
added: 2026-12-11
---

Compares one value against several patterns and runs the block under the first case that fits (Python 3.10 and later).

```python
command = "stop"
match command:
    case "go":
        print("going")
    case "stop" | "halt":
        print("stopping")     # runs
    case _:
        print("unknown")      # _ matches anything else
```

Read more: [Python tutorial 4.7: match](https://docs.python.org/3/tutorial/controlflow.html#match-statements) · [W3Schools: Match](https://www.w3schools.com/python/python_match.asp)
