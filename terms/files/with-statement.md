---
term: with statement
aliases: context manager
builds_on: open()
added: 2026-12-11
---

Opens something, usually a file, for the indented block, and closes it automatically when the block ends, even if an error happens.

```python
with open("notes.txt") as f:
    text = f.read()
# here the file is already closed
```

Read more: [Python tutorial 7.2: Reading and writing files](https://docs.python.org/3/tutorial/inputoutput.html#reading-and-writing-files)
