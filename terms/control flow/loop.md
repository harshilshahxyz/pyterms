---
term: loop
builds_on: indentation
added: 2026-12-05
---

Code that runs the same block again and again.

```python
for letter in "abc":        # a for loop: once per item
    print(letter)

count = 3
while count > 0:            # a while loop: as long as this stays true
    count = count - 1
```

Python has two kinds. A [[for loop]] goes through the items of something one by one; a [[while loop]] keeps going until its condition becomes false. Inside either one, `break` leaves the loop early and `continue` skips to the next round.
