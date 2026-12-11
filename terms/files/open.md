---
term: open()
aliases: open, file mode
builds_on: file, built-in function
added: 2026-12-11
---

A [[built-in function]] that opens a [[file]] and gives you a file object to read or write. The mode says which: "r" read (the default), "w" write (empties the file first), "a" add to the end.

```python
with open("notes.txt", "w") as f:
    f.write("one\ntwo\n")

with open("notes.txt") as f:       # "r" is the default
    for line in f:
        print(line.strip())        # one, then two
```

Read more: [Python tutorial 7.2: Reading and writing files](https://docs.python.org/3/tutorial/inputoutput.html#reading-and-writing-files) · [W3Schools: Read Files](https://www.w3schools.com/python/python_file_open.asp) · [W3Schools: Write/Create Files](https://www.w3schools.com/python/python_file_write.asp) · [PracticePython 22: Read From File](https://practicepython.org/exercise/2014/12/06/22-read-from-file.html)
