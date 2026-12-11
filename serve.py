#!/usr/bin/env python3
"""Run pyterms on your own machine, with editing turned on.

    python3 serve.py          then open http://localhost:8000
    python3 serve.py 8080     to use another port

The published site is these same files served as they are. It has no /api,
so the page stays read-only there. Everything you do here only changes files
under terms/ and images/ (and data/terms.json), which you then commit and push.
"""
import base64
import datetime
import hashlib
import json
import os
import re
import shutil
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import build

TRASH_DIR = os.path.join(build.ROOT, ".trash")
IMAGES_DIR = os.path.join(build.ROOT, "images")
MAX_IMAGE_BYTES = 5 * 1024 * 1024
IMAGE_STARTS = {  # file extension -> how a real file of that kind begins
    "png": (b"\x89PNG\r\n\x1a\n",),
    "jpg": (b"\xff\xd8\xff",),
    "gif": (b"GIF87a", b"GIF89a"),
    "webp": (b"RIFF",),
}
LOCAL_ORIGIN = re.compile(r"^http://(localhost|127\.0\.0\.1)(:\d+)?$")
LOCK = threading.Lock()


class Problem(Exception):
    """Something the person can fix. The message is shown on the page."""


def write(path, text):
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def clean_name(value, what):
    name = " ".join(str(value or "").split())
    if not name:
        raise Problem("Give the %s a name." % what)
    if len(name) > 80:
        raise Problem("That name is too long.")
    return name


def folder_name(value):
    name = re.sub(r"[^A-Za-z0-9 _-]+", "", clean_name(value, "folder")).strip()
    if not name:
        raise Problem("Folder names can use letters, numbers, spaces, - and _.")
    return name


def folder_dir(folder):
    """'classes/advanced' -> (its directory, the tidied path). '' is the top level."""
    parts = [p for p in str(folder or "").split("/") if p]
    if any(p.startswith(".") or "\\" in p or "\0" in p for p in parts):
        raise Problem("That folder name isn't allowed.")
    path = os.path.join(build.TERMS_DIR, *parts)
    if not os.path.isdir(path):
        raise Problem("That folder doesn't exist any more.")
    return path, "/".join(parts)


def term_file(slug, paths):
    if slug not in paths:
        raise Problem("That term doesn't exist any more.")
    return paths[slug]


def create_term(data):
    name = clean_name(data.get("name"), "term")
    directory, _ = folder_dir(data.get("folder"))
    slug = build.slugify(name)
    if slug in build.scan()[2]:
        raise Problem('"%s" is already in the dictionary.' % name)
    term = {"term": name, "added": datetime.date.today().isoformat()}
    write(os.path.join(directory, slug + ".md"), build.render(term, ""))
    return {"slug": slug}


def save_term(data):
    paths = build.scan()[2]
    old_slug = str(data.get("slug") or "")
    old_path = term_file(old_slug, paths)
    name = clean_name(data.get("term"), "term")
    slug = build.slugify(name)
    if slug != old_slug and slug in paths:
        raise Problem('"%s" is already in the dictionary.' % name)
    if "folder" in data:
        directory, _ = folder_dir(data.get("folder"))
    else:
        directory = os.path.dirname(old_path)

    term = {"term": name}
    for key in build.LIST_FIELDS:
        term[key] = build.split_list(str(data.get(key) or ""))
    term["met_in"] = " ".join(str(data.get("met_in") or "").split())
    term["playground"] = " ".join(str(data.get("playground") or "").split())
    term["added"] = build.read_term(old_path)["added"] or datetime.date.today().isoformat()

    new_path = os.path.join(directory, slug + ".md")
    write(new_path, build.render(term, str(data.get("body") or "")))
    if not os.path.samefile(new_path, old_path):
        os.remove(old_path)
    return {"slug": slug}


def move_term(data):
    path = term_file(str(data.get("slug") or ""), build.scan()[2])
    directory, _ = folder_dir(data.get("folder"))
    target = os.path.join(directory, os.path.basename(path))
    if os.path.abspath(target) != os.path.abspath(path):
        if os.path.exists(target):
            raise Problem("A file with that name is already in that folder.")
        os.rename(path, target)
    return {}


def delete_term(data):
    """Deleting moves the file to .trash/ so a slip can be undone."""
    path = term_file(str(data.get("slug") or ""), build.scan()[2])
    os.makedirs(TRASH_DIR, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    os.rename(path, os.path.join(TRASH_DIR, "%s-%s" % (stamp, os.path.basename(path))))
    return {}


def create_folder(data):
    parent, parent_path = folder_dir(data.get("parent"))
    name = folder_name(data.get("name"))
    path = os.path.join(parent, name)
    if os.path.exists(path):
        raise Problem('There is already a folder called "%s".' % name)
    os.mkdir(path)
    write(os.path.join(path, ".gitkeep"), "")  # so git keeps the folder while it is empty
    return {"folder": (parent_path + "/" + name).strip("/")}


def rename_folder(data):
    path, folder = folder_dir(data.get("path"))
    if not folder:
        raise Problem("Pick a folder to rename.")
    name = folder_name(data.get("name"))
    target = os.path.join(os.path.dirname(path), name)
    if os.path.basename(path) != name:
        if os.path.exists(target) and not os.path.samefile(target, path):
            raise Problem('There is already a folder called "%s".' % name)
        os.rename(path, target)
    return {"folder": "/".join(folder.split("/")[:-1] + [name])}


def delete_folder(data):
    path, folder = folder_dir(data.get("path"))
    if not folder:
        raise Problem("Pick a folder to delete.")
    for _, _, filenames in os.walk(path):
        if any(name not in (".gitkeep", ".DS_Store") for name in filenames):
            raise Problem("Move its terms out first, then delete the folder.")
    shutil.rmtree(path)
    return {}


def upload_image(data):
    """Save a pasted, dropped or picked image under images/ and return its path."""
    try:
        raw = base64.b64decode(str(data.get("data") or ""), validate=True)
    except ValueError:
        raise Problem("That image could not be read.")
    if len(raw) > MAX_IMAGE_BYTES:
        raise Problem("That image is over 5 MB. Shrink it first.")
    kind = None
    for extension, starts in IMAGE_STARTS.items():
        if raw.startswith(starts) and (extension != "webp" or raw[8:12] == b"WEBP"):
            kind = extension
    if not kind:
        raise Problem("Only PNG, JPG, GIF and WebP images can be added.")
    term = str(data.get("term") or "").strip()
    label = build.slugify(term)[:40] if term else "image"
    # The name includes a fingerprint of the content, so the same image is only stored once.
    name = "%s-%s.%s" % (label, hashlib.sha1(raw).hexdigest()[:8], kind)
    os.makedirs(IMAGES_DIR, exist_ok=True)
    with open(os.path.join(IMAGES_DIR, name), "wb") as f:
        f.write(raw)
    return {"path": "images/" + name}


ACTIONS = {
    "upload_image": upload_image,
    "create_term": create_term,
    "save_term": save_term,
    "move_term": move_term,
    "delete_term": delete_term,
    "create_folder": create_folder,
    "rename_folder": rename_folder,
    "delete_folder": delete_folder,
}


class Handler(SimpleHTTPRequestHandler):
    extensions_map = dict(SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({".js": "text/javascript", ".json": "application/json", ".md": "text/plain; charset=utf-8"})

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=build.ROOT, **kwargs)

    def log_message(self, format, *args):
        pass  # edits are printed in do_POST; page loads stay quiet

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def reply(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def from_this_machine(self):
        """Only pages served by this server may edit, not other sites open in the browser."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        origin = self.headers.get("Origin")
        return host in ("localhost", "127.0.0.1") and (not origin or bool(LOCAL_ORIGIN.match(origin)))

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/status":
            return self.reply({"edit": True})
        if path == "/data/terms.json":
            with LOCK:
                build.build()  # pick up files edited by hand
        return super().do_GET()

    def do_POST(self):
        if self.path.split("?", 1)[0] != "/api":
            return self.reply({"error": "Not found."}, 404)
        if not self.from_this_machine() or "application/json" not in (self.headers.get("Content-Type") or ""):
            return self.reply({"error": "Not allowed."}, 403)
        try:
            length = int(self.headers.get("Content-Length") or 0)
            data = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
            action = ACTIONS.get(data.get("action")) if isinstance(data, dict) else None
            if not action:
                raise Problem("Unknown action.")
            with LOCK:
                result = action(data)
                build.build()
        except Problem as problem:
            return self.reply({"error": str(problem)}, 400)
        except (ValueError, OSError) as error:
            return self.reply({"error": str(error)}, 400)
        print("%s  %s" % (time.strftime("%H:%M:%S"), data.get("action")))
        return self.reply(result)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    build.build()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    except OSError:
        sys.exit("Port %d is busy. Try: python3 serve.py %d" % (port, port + 1))
    print("pyterms is running at http://localhost:%d  (Ctrl+C to stop)" % port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
