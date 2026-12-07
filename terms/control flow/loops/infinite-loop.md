---
term: infinite loop
builds_on: loop
added: 2026-12-07
---
A [[loop]] that never ends, usually because its condition never becomes False.

```python
n = 0
while n < 5:
    print(n)    # forgot n = n + 1, so n stays 0 forever
```

Press Ctrl+C to stop one in the terminal, or Stop in the Python editor. `while True:` with a [[break]] inside is a deliberate one.
