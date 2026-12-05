---
term: script
aliases: Python file, .py file
builds_on: interpreter
confused_with: module, interactive shell
added: 2026-12-05
---

A text file of Python code, saved with a name ending in `.py`, that the [[interpreter]] runs from top to bottom.

```python
# hello.py
name = "Ada"
print("Hello,", name)
```

```bash
python3 hello.py      # prints: Hello, Ada
```

Unlike the [[interactive shell]], a script shows only what you tell it to print, and it runs the same way every time. Any `.py` file can be run as a script or pulled into another file as a [[module]]; the two words describe how the file is being used, not what is in it.
