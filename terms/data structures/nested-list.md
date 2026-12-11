---
term: nested list
aliases: list of lists, 2D list, grid
builds_on: list, index
added: 2026-12-11
---

A list whose items are lists, often used as a grid of rows and columns.

```python
board = [[1, 2, 3],
         [4, 5, 6]]
board[1]        # [4, 5, 6]: the second row
board[1][2]     # 6: row 1, column 2
len(board)      # 2 rows
```

To make an empty grid use `[[0] * 3 for _ in range(2)]`, not `[[0] * 3] * 2`: the second one repeats the same row list twice.

Read more: [Python tutorial 5.1.4: Nested comprehensions](https://docs.python.org/3/tutorial/datastructures.html#nested-list-comprehensions) · [PracticePython 24: Draw A Game Board](https://practicepython.org/exercise/2014/12/27/24-draw-a-game-board.html)
