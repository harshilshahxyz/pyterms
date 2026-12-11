---
term: input()
aliases: user input
builds_on: built-in function, string
added: 2026-12-11
---

A [[built-in function]] that waits for the user to type a line and press Enter, then gives back what they typed, always as a [[string]].

```python
name = input("Name? ")        # shows Name? and waits
age = int(input("Age? "))     # turn the text into an int to do math
print(name, "is", age)
```

Even if the user types 5, you get "5". Convert it with int() or float() first ([[type conversion]]).

Read more: [W3Schools: User Input](https://www.w3schools.com/python/python_user_input.asp) · [CS Circles 5: Input](https://cscircles.cemc.uwaterloo.ca/5-input/) · [PracticePython 1: Character Input](https://practicepython.org/exercise/2014/01/29/01-character-input.html)
