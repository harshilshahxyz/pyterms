---
term: module
builds_on: script
confused_with: script, package
added: 2026-12-05
---

A `.py` file whose code is meant to be used from other files.

```python
import math                 # a module that comes with Python

print(math.sqrt(16))        # 4.0
print(math.pi)              # 3.141592653589793
```

Any Python file can be a module: save some [[function|functions]] in `helpers.py` and another file can `import helpers`. Python ships with many ready-made modules, called the standard library, such as `math`, `random` and `json`. A package is a folder of modules.
