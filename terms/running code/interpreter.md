---
term: interpreter
aliases: Python interpreter
confused_with: compiler
added: 2026-12-05
---

The program that reads your Python code and carries it out, one statement at a time.

```bash
python3 hello.py      # hand a file to the interpreter
python3               # or start it with no file to get the >>> prompt
```

When you type `python3`, the interpreter is the thing you are starting. It reads each [[statement]], works out what it means and does it straight away, so a mistake on line 10 only shows up after lines 1 to 9 have already run.

A *compiler* translates the whole program into another form first and runs nothing until that is done. Python does quietly compile your code to bytecode along the way, but you still use it as an interpreter.
