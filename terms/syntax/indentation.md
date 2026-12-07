---
term: indentation
met_in: python-course.eu ch 4
added: 2026-12-07
---

The spaces at the start of a line. Python uses them to group lines into blocks: lines indented by the same amount belong to the same block. A colon (:) after if, for, while or def starts a block, and the block ends when the indentation goes back.

```python
if x > 5:
    print("big")       # inside the if
    print("really")    # still inside
print("done")          # outside: always runs
```

Use 4 spaces. Mixing tabs and spaces gives an IndentationError.
