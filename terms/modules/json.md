---
term: json
aliases: JSON
builds_on: dictionary, module
added: 2026-12-11
---

A text format for storing and sending data, written like Python dictionaries and lists. The json module converts between the two.

```python
import json
text = json.dumps({"name": "Ada", "langs": ["py"]})   # dict to text
text                       # '{"name": "Ada", "langs": ["py"]}'
json.loads(text)["name"]   # 'Ada': text back to a dict
```

Read more: [Python tutorial 7.2.2: json](https://docs.python.org/3/tutorial/inputoutput.html#saving-structured-data-with-json) · [W3Schools: JSON](https://www.w3schools.com/python/python_json.asp) · [PracticePython 34: Birthday Json](https://practicepython.org/exercise/2017/02/06/34-birthday-json.html)
