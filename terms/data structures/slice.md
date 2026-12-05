---
term: slice
aliases: slicing
builds_on: index
added: 2026-12-05
---

A run of items taken from a [[string]], [[list]] or [[tuple]] by giving a start and a stop [[index]].

```python
letters = ["a", "b", "c", "d", "e"]
print(letters[1:3])     # ['b', 'c']        from 1 up to, not including, 3
print(letters[:2])      # ['a', 'b']        no start means from the beginning
print(letters[2:])      # ['c', 'd', 'e']   no stop means to the end
print("python"[::-1])   # nohtyp            a step of -1 walks backwards
```

The stop position is never included, so `letters[a:b]` always has `b - a` items. A slice makes a new sequence and leaves the original alone.
