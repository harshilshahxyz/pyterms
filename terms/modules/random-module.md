---
term: random module
aliases: random
builds_on: module
added: 2026-12-11
---

A [[standard library]] module for random choices: numbers, items, shuffles.

```python
import random
random.randint(1, 6)                          # a whole number from 1 to 6
random.choice(["rock", "paper", "scissors"])  # one item
cards = [1, 2, 3, 4]
random.shuffle(cards)                         # mixes the list in place
```

Read more: [W3Schools: Random Module](https://www.w3schools.com/python/module_random.asp) · [PracticePython 8: Rock Paper Scissors](https://practicepython.org/exercise/2014/03/26/08-rock-paper-scissors.html) · [PracticePython 9: Guessing Game One](https://practicepython.org/exercise/2014/04/02/09-guessing-game-one.html)
