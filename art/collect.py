"""Reads every public, non-fork repository of USER and writes data.json and docs/universe/projects.json.

    python art/collect.py [folder to keep the clones in]

It counts what is really there: imports, Dockerfiles, commit times and file names. Standard library and git only.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

USER = "Kanha02052002"
MINE = "kanha"  # commits by bots and tools do not count
HOME = timezone(timedelta(hours=5, minutes=30))
OUT = Path(__file__).with_name("data.json")
INSIDE = OUT.parent.parent / "docs" / "universe" / "projects.json"
LINES = json.loads(OUT.with_name("lines.json").read_text(encoding="utf-8"))["lines"]  # what each project is, in a sentence; GitHub's description is used for the rest
LEFT_OUT = set()  # projects whose commits should not count, such as {"graph-automator", "DSA-Mal-GD"}, where scripts made them
SHOWN = 40  # file names kept per folder; the count is always the full one
ENV = {**os.environ, "GIT_TERMINAL_PROMPT": "0"}

FILES = ["*.py", "*.pyw", "*.ipynb", "package.json", "Cargo.toml", "Dockerfile", "docker-compose*.yml"]
IMPORTS = {
    "PyTorch": "torch", "TensorFlow": "tensorflow|keras", "scikit-learn": "sklearn", "OpenCV": "cv2",
    "MediaPipe": "mediapipe", "YOLO": "ultralytics", "Flask": "flask", "Django": "django", "FastAPI": "fastapi",
    "Streamlit": "streamlit", "Tkinter": "tkinter|ttkbootstrap|customtkinter", "LangChain": r"langchain\w*",
    "Transformers": "transformers|sentence_transformers", "spaCy": "spacy", "NLTK": "nltk", "FAISS": "faiss",
    "pandas": "pandas", "NumPy": "numpy", "MongoDB": "pymongo|mongoengine|motor", "MySQL": "mysql|pymysql|MySQLdb",
    "SQLite": "sqlite3", "Cassandra": "cassandra|cassio|astrapy",
}
PACKAGES = {"React": '"react"', "Tailwind": "tailwindcss", "Three.js": '"three"'}


def ask(url):
    head = {"User-Agent": "profile-stats"}
    if os.environ.get("GITHUB_TOKEN"):
        head["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    with urllib.request.urlopen(urllib.request.Request(url, headers=head), timeout=30) as reply:
        return json.load(reply)


def git(*args, where=None):
    command = ["git", *(["-C", str(where)] if where else []), *args]
    return subprocess.run(command, env=ENV, capture_output=True, text=True, encoding="utf-8", timeout=120)


def fetch(repo, folder):
    place = folder / repo["name"]
    if not place.exists():
        done = git("clone", "-q", "--filter=blob:none", "--single-branch", "--no-checkout", repo["clone_url"], str(place))
        if done.returncode:
            sys.exit(f"Could not clone {repo['name']}: {done.stderr.strip()}. Nothing was written.")
        if repo["size"]:
            git("sparse-checkout", "set", "--no-cone", *FILES, where=place)
            git("checkout", "-q", where=place)
    return place


def tools(place):
    found = set()
    for file in place.rglob("*"):
        if not file.is_file() or re.search(r"[\\/](\.git|site-packages|node_modules|\.?venv)[\\/]", str(file)):
            continue
        name, text = file.name, file.read_text("utf-8", "replace")
        if name.endswith((".py", ".pyw", ".ipynb")):
            found.add("Python")
            if name.endswith(".ipynb"):
                try:
                    text = "\n".join("".join(c.get("source", [])) for c in json.loads(text).get("cells", [])
                                     if c.get("cell_type") == "code")
                except ValueError:
                    continue
            found |= {tool for tool, module in IMPORTS.items()
                      if re.search(rf"^\s*(from|import)\s+({module})(\.|\s|,|$)", text, re.M)}
        elif name == "Cargo.toml":
            found.add("Rust")
        elif name == "package.json":
            found |= {tool for tool, mark in PACKAGES.items() if mark in text}
        else:
            found.add("Docker")
    return sorted(found)


def times(place):
    log = git("log", "--format=%an|%aI", where=place).stdout.splitlines()
    return [datetime.fromisoformat(line.rsplit("|", 1)[1]).astimezone(HOME)
            for line in log if MINE in line.rsplit("|", 1)[0].lower()]


def tree(place):
    """The folders and files of a project: d = folders, f = file names, n = how many files in all."""
    top = {"n": 0}
    for path in git("-c", "core.quotepath=off", "ls-tree", "-r", "--name-only", "HEAD", where=place).stdout.splitlines():
        *folders, file = path.split("/")
        spot = top
        spot["n"] += 1
        for name in folders:
            spot = spot.setdefault("d", {}).setdefault(name, {"n": 0})
            spot["n"] += 1
        if len(spot.setdefault("f", [])) < SHOWN:
            spot["f"].append(file)
    return top


def project(repo, used, stamps, files):
    days = sorted(t.date().isoformat() for t in stamps)
    return {"name": repo["name"], "about": LINES.get(repo["name"], repo["description"] or ""), "site": repo["homepage"] or "", "language": repo["language"] or "", "commits": len(days),
            "first": days[0] if days else repo["created_at"][:10], "last": days[-1] if days else "", "days": sorted(Counter(days).items()), "tools": used, "files": files}


def main(folder):
    folder.mkdir(parents=True, exist_ok=True)
    repos = [r for r in ask(f"https://api.github.com/users/{USER}/repos?per_page=100")
             if not r["fork"] and r["name"] != USER]
    with ThreadPoolExecutor(10) as pool:
        places = list(pool.map(lambda r: fetch(r, folder), repos))
        used, each, trees = list(pool.map(tools, places)), list(pool.map(times, places)), list(pool.map(tree, places))
    each = [[] if r["name"] in LEFT_OUT else ts for r, ts in zip(repos, each)]
    stamps = [t for ts in each for t in ts]
    hours, days = Counter(t.hour for t in stamps), Counter(t.weekday() for t in stamps)
    dates = Counter(t.date().isoformat() for t in stamps)
    best = max(dates.items(), key=lambda d: (d[1], d[0]))
    data = {
        "repos": len(repos),
        "commits": len(stamps),
        "days": len(dates),
        "best_day": list(best),
        "dates": dict(sorted(dates.items())),
        "hours": [hours[h] for h in range(24)],
        "weekdays": [days[d] for d in range(7)],
        "years": dict(sorted(Counter(str(t.year) for t in stamps).items())),
        "languages": dict(Counter(r["language"] for r in repos if r["language"]).most_common()),
        "tools": {r["name"]: t for r, t in sorted(zip(repos, used), key=lambda x: (x[1], x[0]["name"])) if t},
    }
    OUT.write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8", newline="\n")
    INSIDE.parent.mkdir(parents=True, exist_ok=True)
    INSIDE.write_text(json.dumps(sorted(map(project, repos, used, each, trees), key=lambda p: (p["first"], p["name"])), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print({k: v for k, v in data.items() if k != "tools"})


if __name__ == "__main__":
    if len(sys.argv) > 1:
        main(Path(sys.argv[1]))
    else:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
            main(Path(temp))
