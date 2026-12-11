# pyterms learning lab: plan

pyterms stays a dictionary first. The new parts sit beside it and reuse its terms,
folders and links. Nothing in `terms/` is rewritten: definitions stay in your words.

## What exists (December 2026)

- Static site, no build step beyond `build.py` (markdown in `terms/` → `data/terms.json`).
- `assets/app.js` draws the sidebar, term pages and the editor; editing only works through `serve.py`.
- Special pages are hash routes that start with `_`: `#/_python`, `#/_mindmap`, `#/_wordchart`.
- Pyodide already runs in a worker (`pyworker.js`), loaded only when the Python editor opens.
- The mind map and the editor already keep state in `localStorage`.

## Phase 1 (this round)

| Piece | File | What it does |
| --- | --- | --- |
| Python values | `assets/pyvalue.js` | Parses Python literals, prints `repr()`, does `==` and `<` the way Python does (errors included). |
| List simulation | `assets/listops.js` | Every list operation: reference facts (syntax, parameters, return value, mutates or not, time and space), the simulated result, and a step-by-step trace of how CPython does it. A small statement parser so you can type `nums.insert(1, 9)`. |
| Step player | `assets/player.js` | The reusable visualization engine: play, pause, next, previous, restart, speed, active code line, variables, plain-English note per step. Anything that can produce a list of frames can use it, which is how algorithms will plug in later. |
| Lists playground | `assets/playground.js` | The list drawn as boxes with indexes, buttons for every operation, before → after, return value, "changes the list / returns a new value / only reads", complexity, a transcript, and "Check in real Python". |
| Real Python | `assets/pyrun.js` | Runs code through the existing worker, loaded on first use only. Used to check the simulation and to grade written code. |
| Progress | `assets/store.js` | All learning progress in `localStorage`, one versioned object. Every card record carries an update time and the review log is append-only, so a later sync (Cloudflare) can merge by record. Export and import already work. |
| Scheduling | `assets/srs.js` | FSRS-5 (the scheduler Anki uses) with learning steps of 1 and 10 minutes. |
| Cards | `assets/cards.js` | Builds cards from three sources: your term definitions (both directions), `## Cards` sections you write in a term, and the list operations (syntax, predict the output, missing code, choose the method, before/after pictures, time complexity, mutate or new). |
| Review | `assets/review.js` | `#/_review`: due, new, weakest concepts, history, mastery, and the review session (Again · Hard · Good · Easy, keys 1–4). |
| Practice | `assets/practice.js` | `#/_practice`: five levels (recognize, recall syntax, predict, complete, write), generated fresh each time from templates, hints first, answers only after an attempt. Level 5 is graded by real Python. |
| Term pages | `assets/app.js` | A term can link to a playground (`playground: list.append` in its header, or automatically for `list`). The page then shows the interactive part, the reference block, its cards and its practice. |

## Term file schema (all optional, all backwards compatible)

```
---
term: append
playground: list.append        # attach an interactive playground
---

Your one-line definition.        # becomes a definition card (and a reverse card)

## Cards
Q: What does append() return?
A: None. It changes the list instead.
```

## Progress schema (`localStorage["pyterms.learn"]`)

```
{ v: 1,
  cards:    { <card id>: { state, step, due, s, d, reps, lapses, last, susp, u } },
  log:      [ [time, card id, rating, state before, interval days] ],
  practice: { <concept>: { level, hist: [[time, level, right]] } },
  settings: { newPerDay } }
```

Card ids are stable (`term:list:def`, `op:list.append:predict`, `custom:<hash>`), so editing a
definition keeps its history.

## Later phases

1. Strings, tuples, dictionaries, sets, numbers and booleans: each is a new `*ops.js` spec plus a drawer; the player, cards and practice reuse what exists.
2. Algorithms on the player: linear and binary search, the sorts, two pointers, sliding window, recursion, BFS and DFS, backtracking, dynamic programming.
3. Stacks, queues, deques, linked lists, hash maps, heaps, trees and graphs.
4. Roadmap page (syntax → built-in types → methods → control flow → data structures → algorithms → patterns → LeetCode) drawn from `builds_on`, with mastery per stage.
5. Sync progress through Cloudflare, using the merge in `store.js`.
