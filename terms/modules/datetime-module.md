---
term: datetime module
aliases: datetime, dates
builds_on: module
added: 2026-12-11
---

A [[standard library]] module for dates and times.

```python
from datetime import date
today = date.today()
today.year                              # this year, such as 2026
date(2027, 1, 1) - date(2026, 12, 25)   # datetime.timedelta(days=7)
```

Read more: [W3Schools: Dates](https://www.w3schools.com/python/python_datetime.asp) · [PracticePython 39: Character Input Datetime](https://practicepython.org/exercise/2022/03/20/39-character-input-datetime.html)
