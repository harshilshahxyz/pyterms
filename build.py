#!/usr/bin/env python3
"""Turn the markdown files in terms/ into data/terms.json, which the page reads.

    python3 build.py

serve.py runs this for you every time the page loads or you save something,
so you only need it by hand after editing files while the server is off.
"""
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
TERMS_DIR = os.path.join(ROOT, "terms")
DATA_FILE = os.path.join(ROOT, "data", "terms.json")
ASSETS_DIR = os.path.join(ROOT, "assets")
INDEX_FILE = os.path.join(ROOT, "index.html")

LIST_FIELDS = ("aliases", "builds_on", "confused_with")
TEXT_FIELDS = ("met_in", "added", "playground")


def slugify(name):
    """'Type Casting' -> 'type-casting'. Must match slugify() in assets/app.js."""
    name = name.strip()
    slug = re.sub(r"[^a-z0-9_]+", "-", name.lower()).strip("-")
    if not slug:  # a name made only of symbols, like ==
        slug = "sym-" + "".join("%02x" % ord(c) for c in name)[:40]
    return slug


def split_list(value):
    """'class, object,  class' -> ['class', 'object']"""
    seen, items = set(), []
    for item in value.split(","):
        item = " ".join(item.split())
        if item and item.lower() not in seen:
            seen.add(item.lower())
            items.append(item)
    return items


def parse(text):
    """Split the text of a term file into (header dict, body)."""
    text = text.lstrip("﻿").replace("\r\n", "\n")
    header, body = {}, text
    if text.startswith("---\n"):
        end = text.find("\n---", 3)
        if end != -1:
            for line in text[4:end].split("\n"):
                if ":" in line:
                    key, value = line.split(":", 1)
                    header[key.strip().lower()] = value.strip()
            rest = text.find("\n", end + 1)
            body = text[rest + 1:] if rest != -1 else ""
    return header, body.strip("\n")


def render(term, body):
    """The reverse of parse(): the text of a term file."""
    lines = ["---", "term: " + term["term"]]
    for key in LIST_FIELDS:
        if term.get(key):
            lines.append("%s: %s" % (key, ", ".join(term[key])))
    for key in TEXT_FIELDS:
        if term.get(key):
            lines.append("%s: %s" % (key, term[key]))
    lines.append("---")
    body = body.replace("\r\n", "\n").strip("\n")
    return "\n".join(lines) + "\n" + ("\n" + body + "\n" if body else "")


def read_term(path):
    with open(path, encoding="utf-8") as f:
        header, body = parse(f.read())
    name = os.path.splitext(os.path.basename(path))[0]
    term = {"term": header.get("term") or name, "body": body}
    for key in LIST_FIELDS:
        term[key] = split_list(header.get(key, ""))
    for key in TEXT_FIELDS:
        term[key] = header.get(key, "")
    return term


def scan():
    """Walk terms/. Returns (folders, terms, {slug: file path}, warnings)."""
    folders, terms, paths, warnings = [], [], {}, []
    for directory, subdirs, filenames in os.walk(TERMS_DIR):
        subdirs[:] = sorted(d for d in subdirs if not d.startswith("."))
        relative = os.path.relpath(directory, TERMS_DIR)
        folder = "" if relative == "." else relative.replace(os.sep, "/")
        if folder:
            folders.append(folder)
        for filename in sorted(filenames):
            if not filename.endswith(".md") or filename.startswith("."):
                continue
            path = os.path.join(directory, filename)
            slug = slugify(filename[:-3])
            if slug in paths:
                warnings.append("%s is skipped: %s already uses the name '%s'" % (
                    os.path.relpath(path, ROOT), os.path.relpath(paths[slug], ROOT), slug))
                continue
            term = read_term(path)
            term["slug"] = slug
            term["folder"] = folder
            paths[slug] = path
            terms.append(term)
    terms.sort(key=lambda t: t["slug"])
    return sorted(folders), terms, paths, warnings


STAMP = re.compile(rb"\?v=\w*")
STATIC_IMPORT = re.compile(r"""(\b(?:from|import)\s*['"]\./[\w.-]+\.js)(?:\?v=\w*)?(['"])""")


def stamp_assets():
    """Write a fingerprint of assets/ into index.html as ?v=... on the script and stylesheet,
    and onto every "from './x.js'" inside assets/*.js.

    Browsers keep copies of those files for a while. When any of them changes, the stamp
    changes too, so the page asks for the new files instead of mixing old and new ones.
    Every module is then loaded under one address, so each runs once and is shared.
    """
    if not os.path.isdir(ASSETS_DIR) or not os.path.exists(INDEX_FILE):
        return
    digest = hashlib.sha1()
    names = sorted(n for n in os.listdir(ASSETS_DIR) if os.path.isfile(os.path.join(ASSETS_DIR, n)) and not n.startswith("."))
    for name in names:
        with open(os.path.join(ASSETS_DIR, name), "rb") as f:
            content = f.read()
        digest.update(name.encode("utf-8"))
        # The stamps themselves are left out, so writing them doesn't change the fingerprint.
        digest.update(STAMP.sub(b"", content) if name.endswith(".js") else content)
    version = digest.hexdigest()[:8]

    for name in names:
        if not name.endswith(".js"):
            continue
        path = os.path.join(ASSETS_DIR, name)
        with open(path, encoding="utf-8", newline="") as f:
            text = f.read()
        stamped = STATIC_IMPORT.sub(r"\g<1>?v=%s\g<2>" % version, text)
        if stamped != text:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(stamped)

    with open(INDEX_FILE, encoding="utf-8", newline="") as f:
        html = f.read()
    stamped = re.sub(r'(assets/[\w.-]+\.(?:js|css))(?:\?v=\w*)?"', r'\g<1>?v=%s"' % version, html)
    if stamped != html:
        with open(INDEX_FILE, "w", encoding="utf-8", newline="") as f:
            f.write(stamped)


def build():
    """Write data/terms.json (only when something changed). Returns the term count."""
    stamp_assets()
    os.makedirs(TERMS_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
    folders, terms, _, warnings = scan()
    text = json.dumps({"folders": folders, "terms": terms}, indent=1, ensure_ascii=False, sort_keys=True) + "\n"
    current = None
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, encoding="utf-8") as f:
            current = f.read()
    if text != current:
        with open(DATA_FILE, "w", encoding="utf-8") as f:
            f.write(text)
    for warning in warnings:
        print("warning:", warning, file=sys.stderr)
    return len(terms)


if __name__ == "__main__":
    count = build()
    print("data/terms.json: %d term%s" % (count, "" if count == 1 else "s"))
