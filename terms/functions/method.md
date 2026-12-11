---
term: method
aliases: methods
builds_on: function, object
confused_with: function
added: 2026-12-11
---

A function that belongs to an object, called with a dot after the value: value.method().

```python
nums = [3, 1, 2]
nums.append(4)     # a list method
"hi".upper()       # a string method: 'HI'
len(nums)          # not a method: a function that you pass nums to
```

Which methods a value has depends on its type: strings have upper, lists have append.

Read more: [CS Circles 14: Methods](https://cscircles.cemc.uwaterloo.ca/14-methods/)
