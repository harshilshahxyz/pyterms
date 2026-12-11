---
term: f-string
aliases: formatted string literal, f string, string formatting
builds_on: string
confused_with: string concatenation
added: 2026-12-11
---

A string with f before the quotes. Anything inside {curly brackets} is worked out and put into the text.

```python
name, age = "Ada", 36
f"{name} is {age}"         # 'Ada is 36'
f"{age + 1} next year"     # '37 next year'
f"{3.14159:.2f}"           # '3.14': two decimal places
```

Read more: [Python tutorial 7.1.1: f-strings](https://docs.python.org/3/tutorial/inputoutput.html#formatted-string-literals) · [W3Schools: Format Strings](https://www.w3schools.com/python/python_strings_format.asp) · [PracticePython 38: f Strings](https://practicepython.org/exercise/2022/03/06/38-f-strings.html)
