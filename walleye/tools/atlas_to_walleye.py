#!/usr/bin/env python3
"""Convert atlas entity scenes into Walleye scenes (format version 1).

Reads every _atlas_entities/**/*.md, takes the `scene` front matter value
(a JSON object) and wraps it, unchanged, under the "atlas" key of a Walleye
scene.

  --all      write every converted scene to walleye/examples/scenes/atlas/<id>.json
  (default)  write the chosen set to walleye/examples/scenes/<id>.json and
             walleye/examples/atlas-manifest.json

Chosen set (max 8): the first three Tammes entries, the first three annuli
entries whose scene has a "surface", any entry whose title or file name
mentions "catenoid", and (if present) the critical catenoid scene of
atlas/minimal-annuli.md under the id "atlas-critical-catenoid".
"""

import argparse
import glob
import json
import os
import re
import sys

import yaml

# This repository (the scenes are written here) and the website checkout that holds the atlas
# (read from there; --site, default: the folder next to this repository named wkusner.github.io).
WALLEYE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ROOT = os.path.abspath(os.path.join(WALLEYE, "..", "wkusner.github.io"))
ENTITIES = os.path.join(ROOT, "_atlas_entities")
ATLAS_PAGES = os.path.join(ROOT, "atlas")
SCENES_OUT = os.path.join(WALLEYE, "examples", "scenes")
MANIFEST_OUT = os.path.join(WALLEYE, "examples", "atlas-manifest.json")
MAX_CHOSEN = 8
CREDIT_PREFIX = "From the Atlas of critical configurations"


def read_front_matter(path):
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    if not text.startswith("---"):
        return None
    parts = text.split("\n---", 1)
    if len(parts) < 2:
        return None
    return yaml.safe_load(parts[0][3:]) or {}


def plain(value):
    """Front matter text as plain text: collapse whitespace, drop $...$ math markers."""
    if value is None:
        return None
    s = str(value).replace("$", "")
    s = re.sub(r"\s+", " ", s).strip()
    return s or None


def first_sentence(text):
    text = plain(text)
    if not text:
        return None
    m = re.match(r"(.+?[.!?])(\s|$)", text)
    s = m.group(1) if m else text
    s = s[0].upper() + s[1:]
    return s if s.endswith((".", "!", "?")) else s + "."


def load_scene(path):
    """Return (front matter dict, scene object) or None when there is no scene."""
    fm = read_front_matter(path)
    if not fm or "scene" not in fm or fm["scene"] in (None, ""):
        return None
    scene = fm["scene"]
    if isinstance(scene, str):
        scene = json.loads(scene)
    if not isinstance(scene, dict):
        raise ValueError(f"scene is not an object in {path}")
    return fm, scene


def build(folder, path, fm, scene):
    stem = os.path.splitext(os.path.basename(path))[0]
    sid = f"atlas-{folder}-{stem}"
    title = plain(fm.get("title")) or stem
    permalink = fm.get("permalink")
    credit = f"{CREDIT_PREFIX}, {permalink}" if permalink else CREDIT_PREFIX
    alt = plain(scene.get("alt")) or f"Interactive 3D scene: {title}."
    out = {"version": 1, "id": sid, "title": title, "alt": alt}
    note = plain(fm.get("scene_note"))
    if note:
        out["caption"] = note[0].upper() + note[1:]
    out["credit"] = credit
    out["atlas"] = scene
    blurb = first_sentence(fm.get("scene_note")) or first_sentence(title)
    return sid, out, blurb


def collect():
    items = []
    for path in sorted(glob.glob(os.path.join(ENTITIES, "**", "*.md"), recursive=True)):
        folder = os.path.basename(os.path.dirname(path))
        loaded = load_scene(path)
        if loaded is None:
            continue
        fm, scene = loaded
        sid, out, blurb = build(folder, path, fm, scene)
        items.append({
            "folder": folder,
            "stem": os.path.splitext(os.path.basename(path))[0],
            "id": sid,
            "scene": out,
            "blurb": blurb,
            "has_surface": "surface" in scene,
            "mentions_catenoid": "catenoid" in (sid + " " + out["title"]).lower(),
        })
    return items


def choose(items):
    chosen = []
    seen = set()

    def add(item):
        if item["id"] not in seen and len(chosen) < MAX_CHOSEN:
            seen.add(item["id"])
            chosen.append(item)

    for it in [i for i in items if i["folder"] == "tammes"][:3]:
        add(it)
    for it in [i for i in items if i["folder"] == "annuli" and i["has_surface"]][:3]:
        add(it)
    for it in items:
        if it["mentions_catenoid"]:
            add(it)
    return chosen


def find_minimal_annuli_catenoid():
    """A scene in atlas/minimal-annuli.md whose surface is the catenoid, or None."""
    path = os.path.join(ATLAS_PAGES, "minimal-annuli.md")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    candidates = []
    for m in re.finditer(r"<script type=\"application/json\">(.*?)</script>", text, re.S):
        candidates.append(m.group(1))
    for m in re.finditer(r"\{[^{}]*\"surface\"\s*:\s*\{\s*\"type\"\s*:\s*\"catenoid\".*?\}\s*\}", text, re.S):
        candidates.append(m.group(0))
    for raw in candidates:
        try:
            obj = json.loads(raw)
        except ValueError:
            continue
        if isinstance(obj, dict) and isinstance(obj.get("surface"), dict) \
                and obj["surface"].get("type") == "catenoid":
            return obj
    return None


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--all", action="store_true", help="write every converted scene to scenes/atlas/")
    ap.add_argument("--site", help="path to a checkout of wkusner.github.io (default: ../wkusner.github.io)")
    args = ap.parse_args()
    global ROOT, ENTITIES, ATLAS_PAGES
    if args.site:
        ROOT = os.path.abspath(args.site)
        ENTITIES = os.path.join(ROOT, "_atlas_entities")
        ATLAS_PAGES = os.path.join(ROOT, "atlas")

    items = collect()
    print(f"converted {len(items)} atlas entity scenes", file=sys.stderr)

    if args.all:
        for it in items:
            write_json(os.path.join(SCENES_OUT, "atlas", it["id"] + ".json"), it["scene"])
        print(f"wrote {len(items)} scenes to {os.path.join(SCENES_OUT, 'atlas')}")
        return

    chosen = choose(items)
    entries = [
        {"id": it["id"], "scene": it["scene"], "blurb": it["blurb"]} for it in chosen
    ]

    mc = find_minimal_annuli_catenoid()
    if mc is not None and len(entries) < MAX_CHOSEN and not any(e["id"] == "atlas-critical-catenoid" for e in entries):
        scene = {
            "version": 1,
            "id": "atlas-critical-catenoid",
            "title": "The critical catenoid",
            "alt": "Interactive 3D scene: the critical catenoid.",
            "credit": f"{CREDIT_PREFIX}, /atlas/minimal-annuli/",
            "atlas": mc,
        }
        entries.append({"id": "atlas-critical-catenoid", "scene": scene,
                        "blurb": "The critical catenoid, a free boundary minimal annulus in the unit ball."})
    else:
        print("atlas/minimal-annuli.md: no catenoid scene found, not added", file=sys.stderr)

    manifest = []
    for e in entries:
        scene = e["scene"]
        write_json(os.path.join(SCENES_OUT, e["id"] + ".json"), scene)
        manifest.append({
            "id": e["id"],
            "title": scene["title"],
            "category": "mathematics",
            "scene": f"examples/scenes/{e['id']}.json",
            "thumb": None,
            "blurb": e["blurb"],
            "credit": scene["credit"],
            "tags": ["atlas"],
            "level": "advanced",
        })
    write_json(MANIFEST_OUT, manifest)
    print(f"wrote {len(entries)} scenes and {os.path.relpath(MANIFEST_OUT, ROOT)}")


if __name__ == "__main__":
    main()
