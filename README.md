# pyterms

A plain dictionary of Python and computer science terms, and a place to practise them every day. Published at [pyterms.com](https://pyterms.com).

I'm learning Python from scratch. Every term I run into goes in here with a small example, and the site turns the terms into flashcards, exercises and step-by-step pictures, so I keep seeing them until they stick.

The terms follow the courses I'm learning from: [Python from Scratch](https://open.cs.uwaterloo.ca/python-from-scratch/), [CS Circles](https://cscircles.cemc.uwaterloo.ca/), the [Python tutorial](https://docs.python.org/3/tutorial/index.html), [W3Schools Python](https://www.w3schools.com/python/default.asp) and [PracticePython](https://practicepython.org/). A term that ends in a **Read more** line links to the matching pages in those courses. Those terms were filled in from the courses, and I rewrite them in my own words as I meet them.

![The home page: what's due today, the roadmap and every folder](docs/screenshots/home.png)

![A term page: the definition, an example, links to the courses, and related terms on the right](docs/screenshots/term-page.png)

## What's in it

The folders follow the roadmap on the home page, from syntax up to LeetCode:

- **Python syntax:** basics, syntax, running code, operators, input and output
- **Built-in types:** primitive types, data structures
- **Methods and functions:** functions, modules, oop, plus every list operation in the playground
- **Control flow:** control flow (with loops), errors, files
- **Algorithms:** algorithms

Data structures beyond lists, patterns and LeetCode problems come later.

## Run it

```
python3 serve.py
```

Open http://localhost:8000. Editing is on only here, on your machine. The published site is the same files with no server behind them, so it is read-only.

## Add and organize

![The editor: a term's definition, links and relations](docs/screenshots/editor.png)

- **+ Term** / **+ Folder** at the bottom of the sidebar. Type a name, press Enter.
- Hover a folder for **+** (new term inside it), rename, and delete (empty folders only).
- Drag a term onto a folder to move it. Drop it on empty space to take it out of a folder.
- Grey dashed terms are mentioned but not written yet. Click one to create it.
- In the editor, Tab indents and Cmd/Ctrl+S saves.
- Links to other sites: in the editor, select the words and paste the address over them. That writes `[words](https://address)`. **Add link** or Cmd/Ctrl+K writes the brackets for you to fill in. An address typed on its own is linked as it stands.
- Images: in the editor, click **Add image**, or paste or drop one into the definition box. It is saved in `images/` and shows where its line is. Text inside the `[ ]` is the caption.
- A new top-level folder shows on the home page straight away. To count it toward a roadmap stage, add its name to `ROADMAP` at the top of `assets/cards.js`, and to `STAGE` just above it, which decides when its flashcards come up.

## Learn

None of this changes your term files.

The tabs along the top lead to each part. The home page brings them together: what is due today, the roadmap, every folder with its progress, your weakest concepts and the newest terms. **Dictionary** lists every term A to Z. Each folder has its own page, and term pages keep related terms, study links and the rest of the folder in a column on the right.

![The lists playground: before and after, what it returned, and how long it takes](docs/screenshots/playground.png)

- **Playground** draws a list as numbered boxes. Every list operation has a control written as the code it runs (`nums.insert(1, 9)`), or type any line at `>>>`. You see before and after, what it returned, whether it changed the list or made a new value, and how long it takes. **Step through** replays the operation one step at a time with the code, the variables and a note for each step. Each operation also has its own page with the reference, an example and the common mistakes.
- **Review** is a flashcard deck, scheduled the way Anki does it (FSRS). Rate each card Again, Hard, Good or Easy (keys 1 to 4). Cards you keep missing come first, and the page shows what is due, what is new, your weakest concepts, mastery by folder and the last 30 days. *New cards a day* sets the pace.
- Cards come from the definitions (term → definition, and the reverse), from a `## Cards` section in a term, and from the list operations (write the code, predict the output, fill the gap, choose the method, before/after pictures, time complexity).
- **Practice** makes a fresh exercise every time, in five levels: recognize, recall the syntax, predict the output, complete the code, write the code. Hints come one at a time; the answer only after you have tried. Three right in a row moves an operation up a level. Level 5 is graded by running real Python.
- **Mind map** is a scratch space for connecting ideas: boxes, branches, notes and shapes.
- **Word chart** draws every term by how much the other entries use it. **All words** switches to every word in the dictionary.

![A review card, with the answer shown and the four ratings](docs/screenshots/review.png)

The playground is a simulation of Python's lists, written to match Python 3.14 (the Python the site runs) down to the error messages and how much memory a list reserves. **Check in real Python** runs the same lines in Pyodide and compares.

Progress is saved in each visitor's own browser, so everyone who uses the site gets their own. On the Review page, **Export** downloads your cards and practice as a file and **Import** merges one back in. The mind map is saved in the browser the same way.

## Python editor

![The Python editor running a short program](docs/screenshots/python-editor.png)

The **Python editor** tab opens a code box with a shell under it. The Python runs in the visitor's own browser (Pyodide, loaded from a CDN the first time), so it works on the published site too and needs an internet connection. Stop ends a program that never finishes.

## Where things live

```
terms/              one .md file per term; subfolders are the sidebar folders
images/             pictures used in definitions
data/terms.json     built from terms/; this is what the page reads
assets/
  app.js              the pages, sidebar, search and editor
  style.css           every style
  layout.js           the path bar, panels and right-hand column every page uses
  termkit.js          the extra sections on term and operation pages
  pyvalue.js          Python values: how they print, compare and sort
  listops.js          every list operation, step by step, plus its reference facts
  minipy.js           the small Python that runs the playground, cards and practice
  listdraw.js         draws a list as boxes and animates the changes
  player.js           the step-by-step player (play, pause, step back, speed)
  playground.js       the lists playground
  pyhighlight.js      colours Python code
  cards.js, srs.js    the flashcards, their scheduling and the roadmap
  store.js            progress saved in the browser
  review.js           the Review page
  practice.js         the Practice page
  pyrun.js            runs real Python for Check in real Python and level 5
  pyeditor.js         the Python editor page
  pyworker.js         runs Pyodide off the page, so a long program can be stopped
  mindmap.js          the mind map
  wordchart.js        the word chart
docs/PLAN.md        what was built and what comes next
docs/screenshots/   the pictures in this README
serve.py            local server with editing
build.py            rebuilds data/terms.json
```

A term file:

````
---
term: constructor
aliases: initializer
builds_on: class, object, method
confused_with: __new__
met_in: where you ran into it
added: 2026-12-05
---

One plain sentence that says what it is.

```python
# the smallest example that shows it
```

Anything else worth knowing. Link other terms with [[term]] or [[term|other text]].
Link to another site with [the words to click](https://example.com/page).

![caption shown under the picture](images/constructor-1a2b3c4d.png)

Read more: [Course: page title](https://example.com/page) · [Another course](https://example.com/other)
````

The first paragraph is the one-line definition. "Leads to" is worked out from other terms' `builds_on`, so you never write it. The `Read more:` line is optional and is just a line of links.

You can also create, move or edit these files by hand. The local site picks the changes up on the next page load.

### Optional extras in a term file

```
---
term: append
playground: list.append
---

Your one-line definition.

## Cards
Q: What does append() return?
A: None. It changes the list instead.
```

`playground:` puts the matching playground on the term page (`list` for all the basics, or one operation such as `list.append`). A term called `list`, or one named like `list.append()`, gets it without asking. Each `Q:`/`A:` pair is a card. The `## Cards` section is shown under the definition, not inside it.

## Publish

Commit and push everything, including `data/terms.json`. If you edited files by hand with the server off, run `python3 build.py` first.

`build.py` also stamps `index.html`, and the `import` lines inside `assets/*.js`, with a `?v=` code that changes whenever a file in `assets/` changes. That makes visitors' browsers fetch the new scripts and styles straight away instead of using older saved copies.

`CNAME` and `.nojekyll` are there for GitHub Pages (serve from the repository root). Other static hosts ignore them.
