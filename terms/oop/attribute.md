---
term: attribute
aliases: attributes, property, instance variable
builds_on: object
added: 2026-12-11
---

A value stored on an object, reached with a dot: object.name.

```python
class Point:
    def __init__(self, x, y):
        self.x = x      # x and y become attributes
        self.y = y

p = Point(3, 4)
p.x                     # 3
p.y = 10                # attributes can be changed
```

Read more: [W3Schools: Class Properties](https://www.w3schools.com/python/python_class_properties.asp)
