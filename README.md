# pyterms

A plain dictionary of Python and computer science terms. Published at pyterms.com.

I'm learning Python from scratch, and every term I run into goes in here, in my own words, with a small example.

![A term page: the definition, a code example and linked terms](docs/screenshots/term-page.png)

![The editor, where terms are written and saved locally](docs/screenshots/editor.png)

![The built-in Python editor, running code in the browser](docs/screenshots/python-editor.png)

## Run it

```
python3 serve.py
```

Open http://localhost:8000. Editing is on only here, on your machine. The published site is the same files with no server behind them, so it is read-only.

## Add and organize

- **+ Term** / **+ Folder** at the bottom of the sidebar. Type a name, press Enter.
- Hover a folder for **+** (new term inside it), rename, and delete (empty folders only).
- Drag a term onto a folder to move it. Drop it on empty space to take it out of a folder.
- Grey dashed terms are mentioned but not written yet. Click one to create it.
- In the editor, Tab indents and Cmd/Ctrl+S saves.
- Links to other sites: in the editor, select the words and paste the address over them. That writes `[words](https://address)`. **Add link** or Cmd/Ctrl+K writes the brackets for you to fill in. An address typed on its own is linked as it stands.
- Images: in the editor, click **Add image**, or paste or drop one into the definition box. It is saved in `images/` and shows where its line is. Text inside the `[ ]` is the caption.

## Python editor

The **Python editor** button opens a code box with a shell under it. The Python runs in the visitor's own browser (Pyodide, loaded from a CDN the first time), so it works on the published site too and needs an internet connection. Stop ends a program that never finishes.

## Where things live

```
terms/              one .md file per term; subfolders are the sidebar folders
images/             pictures used in definitions
data/terms.json     built from terms/; this is what the page reads
assets/             app.js, wordchart.js, pyeditor.js, pyworker.js, style.css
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
````

The first paragraph is the one-line definition. "Leads to" is worked out from other terms' `builds_on`, so you never write it.

You can also create, move or edit these files by hand. The local site picks the changes up on the next page load.

## Publish

Commit and push everything, including `data/terms.json`. If you edited files by hand with the server off, run `python3 build.py` first.

`build.py` also stamps `index.html` with a `?v=` code that changes whenever a file in `assets/` changes. That makes visitors' browsers fetch the new scripts and styles straight away instead of using older saved copies.

`CNAME` and `.nojekyll` are there for GitHub Pages (serve from the repository root). Other static hosts ignore them.
