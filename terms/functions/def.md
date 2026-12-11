---
term: def
aliases: function definition, define
builds_on: function, code block
added: 2026-12-11
---

The [[keyword]] that starts a function definition: def, the name, the parameters in brackets, a colon, then the indented body.

```python
def greet(name):          # def name(parameters):
    print("Hi", name)     # the body

greet("Ada")              # Hi Ada
```

Defining a function only stores it. Nothing in the body runs until you call it.

Read more: [Python tutorial 4.8: Defining functions](https://docs.python.org/3/tutorial/controlflow.html#defining-functions) · [CS Circles 10: def](https://cscircles.cemc.uwaterloo.ca/10-def/)
