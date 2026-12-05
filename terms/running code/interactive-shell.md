---
term: interactive shell
aliases: REPL, Python shell
builds_on: interpreter
confused_with: terminal, script
added: 2026-12-05
---

The `>>>` prompt you get by starting the [[interpreter]] with no file: type one line, see the result, type the next.

```text
$ python3
>>> 2 + 3
5
>>> name = "Ada"
>>> name.upper()
'ADA'
>>> exit()
```

It is also called a REPL: read a line, evaluate it, print the result, loop. Nothing you type is saved, which makes it good for trying things out and bad for keeping them. Code you want to keep goes in a [[script]].
