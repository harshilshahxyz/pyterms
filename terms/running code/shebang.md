---
term: shebang
aliases: hashbang
builds_on: script, interpreter
confused_with: comment
added: 2026-12-05
---

A first line starting with `#!` that tells the operating system which program should run the file.

```python
#!/usr/bin/env python3
print("Hello")
```

With that line in place, and once the file is marked executable with [[chmod +x]], you can run it as `./hello.py` instead of `python3 hello.py`. Writing `/usr/bin/env python3` means "use whichever python3 this machine finds first", which is safer than hard-coding one path.

Python itself treats the line as an ordinary [[comment]]. It is a macOS and Linux convention, and it only works on the very first line.
