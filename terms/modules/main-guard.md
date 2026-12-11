---
term: main guard
aliases: __name__, __main__
builds_on: module, script
added: 2026-12-11
---

The line `if __name__ == "__main__":`. The code under it runs only when the file is run directly, not when another file imports it.

```python
def main():
    print("running as a script")

if __name__ == "__main__":
    main()
```

Python sets `__name__` to "__main__" in the file you run, and to the module's own name in files that get imported.

Read more: [Python tutorial 6.1.1: Modules as scripts](https://docs.python.org/3/tutorial/modules.html#executing-modules-as-scripts)
