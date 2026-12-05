---
term: list
builds_on: data type, index
confused_with: tuple
added: 2026-12-05
---

An ordered collection of [[value|values]] that you can change, written in square brackets.

```python
fruits = ["apple", "banana"]
fruits.append("cherry")     # add to the end
print(fruits[0])            # apple   positions start at 0
print(len(fruits))          # 3
fruits[1] = "blueberry"     # replace an item
print(fruits)               # ['apple', 'blueberry', 'cherry']
```

A list keeps its items in the order you put them and can hold any mix of types. Reach for it whenever you have "several of something".
