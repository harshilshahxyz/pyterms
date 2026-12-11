---
term: nested if
aliases: nested ifs, nested conditionals
builds_on: if statement
added: 2026-12-11
---

An if inside another if's block. The inner one is only checked when the outer one is True.

```python
age, has_ticket = 20, True
if age >= 18:
    if has_ticket:
        print("come in")
    else:
        print("buy a ticket")
```

Two levels are fine. Deeper ones are often easier to read rewritten with and.

Read more: [W3Schools: Nested If](https://www.w3schools.com/python/python_if_nested_if.asp)
