---
term: file
aliases: files, text file
added: 2026-12-11
---

Data saved on disk under a name, such as notes.txt, so it's still there after your program ends. Programs read and write files with [[open()]].

```python
with open("notes.txt", "w") as f:
    f.write("first line\n")
```

Read more: [W3Schools: File Handling](https://www.w3schools.com/python/python_file_handling.asp) · [PracticePython 21: Write To A File](https://practicepython.org/exercise/2014/11/30/21-write-to-a-file.html)
