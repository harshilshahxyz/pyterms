---
term: chmod +x
aliases: execute permission
builds_on: script, shebang, terminal
added: 2026-12-05
---

The [[terminal]] command that marks a file as allowed to be run as a program.

```bash
chmod +x hello.py     # add (+) the execute (x) permission
./hello.py            # now the file can be run directly
```

`chmod` stands for "change mode". On macOS and Linux every file carries read, write and execute permissions, and a new [[script]] starts out without the execute one. Running `./hello.py` works only when the file has both this permission and a [[shebang]] line naming the [[interpreter]].

Running `python3 hello.py` never needs it, because there the program being executed is `python3` and your file is only its input.
