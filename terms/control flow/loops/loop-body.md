---
term: loop body
builds_on: loop, indentation
added: 2026-12-07
---
The indented code under a loop's first line. It runs once per [[iteration]].

```python
for n in range(3):
    print(n)          # loop body
    print("again")    # still the loop body
print("done")         # not in the body: runs once, after the loop
```
