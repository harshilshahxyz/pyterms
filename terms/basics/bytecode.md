---
term: bytecode
builds_on: source code, compiler
added: 2026-12-06
---

Lower-level instructions that Python makes from your [[source code]] before running it. Python does not run your .py file directly: the [[compiler]] turns it into bytecode, and the [[pvm]] executes that.

Python saves the bytecode of imported files as .pyc files in a `__pycache__` folder (this project has one), so the next run can skip compiling.

```python
import dis
dis.dis("x = 10")   # prints the bytecode for one line
```
