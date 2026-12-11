---
term: import
aliases: import statement, from import
builds_on: module
added: 2026-12-11
---

Loads a [[module]] so you can use what's in it. Import the whole module, or just the names you need.

```python
import math
math.pi                  # 3.141592653589793

from math import sqrt
sqrt(25)                 # 5.0: no "math." needed

import random as rnd     # a shorter name for the module
```

Read more: [Python tutorial 6: Modules](https://docs.python.org/3/tutorial/modules.html) · [W3Schools: Modules](https://www.w3schools.com/python/python_modules.asp)
