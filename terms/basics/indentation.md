---
term: indentation
builds_on: statement
added: 2026-12-05
---

The spaces at the start of a line. In Python they decide which lines belong together as a block.

```python
for n in range(3):
    print(n)        # indented: runs each time round the loop
print("done")       # not indented: runs once, after the loop
```

Other languages mark blocks with braces. Python uses the indentation itself, so it is part of the meaning and not just style. The convention is four spaces per level, and lines in the same block must be indented by the same amount or you get an `IndentationError`.
