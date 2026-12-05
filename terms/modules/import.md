---
term: import
builds_on: module
added: 2026-12-05
---

The [[statement]] that makes the code in a [[module]] available in your file.

```python
import math
from random import randint      # take one name out of a module
import datetime as dt           # give a module a shorter name

print(math.floor(2.7))                  # 2
print(randint(1, 6) in range(1, 7))     # True
print(dt.date(2026, 12, 5).year)        # 2026
```

`import math` gives you the whole module, and you reach inside it with a dot. `from ... import ...` brings one name in directly. By convention imports go at the top of the file.
