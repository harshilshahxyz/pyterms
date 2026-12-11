---
term: code block
aliases: block, blocks
builds_on: indentation
added: 2026-12-11
---

Lines indented together under a line that ends with a colon. The block belongs to that line: it runs as part of the if, loop or function above it.

```python
def greet(name):           # the colon starts a block
    message = "Hi " + name
    print(message)         # same indent: same block
greet("Ada")               # back at the left edge: outside the block
```

Read more: [Python tutorial 4.1: if](https://docs.python.org/3/tutorial/controlflow.html#if-statements)
