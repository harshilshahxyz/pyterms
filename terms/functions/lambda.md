---
term: lambda
aliases: lambda function, anonymous function
builds_on: function, expression
added: 2026-12-11
---

A small function written as a single expression, with no def and no name. Mostly passed straight into another function.

```python
square = lambda n: n * n
square(5)                                # 25
words = ["kiwi", "fig", "banana"]
sorted(words, key=lambda w: len(w))      # ['fig', 'kiwi', 'banana']
```

Read more: [Python tutorial 4.9.6: Lambda](https://docs.python.org/3/tutorial/controlflow.html#lambda-expressions) · [W3Schools: Lambda](https://www.w3schools.com/python/python_lambda.asp)
