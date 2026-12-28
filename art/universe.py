"""Looks up account numbers on GitHub and writes universe.json, which places the stars in galaxy.svg.

GitHub numbers accounts in the order they are opened, so a number says how far from the start someone joined.
"""
import json
import os
import urllib.request
from datetime import date, timedelta
from pathlib import Path

FILE = Path(__file__).with_name("universe.json")
ME = "Kanha02052002"
MARKS = {"Python": "python", "OpenCV": "opencv", "PyTorch": "pytorch", "Streamlit": "streamlit", "LangChain": "langchain-ai"}


def get(path):
    request = urllib.request.Request("https://api.github.com/" + path, headers={"Accept": "application/vnd.github+json", "User-Agent": "profile-readme"})
    if os.environ.get("GITHUB_TOKEN"):
        request.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
    with urllib.request.urlopen(request, timeout=30) as reply:
        return json.load(reply)


if __name__ == "__main__":
    me = get(f"users/{ME}")
    recent = get(f"search/users?q=created:%3E{date.today() - timedelta(8)}&sort=joined&order=desc&per_page=5")["items"]
    old = json.loads(FILE.read_text(encoding="utf-8"))["newest"] if FILE.exists() else 0
    out = {"name": me["login"], "number": me["id"], "opened": me["created_at"][:10], "newest": max([old, *(u["id"] for u in recent)]),
           "marks": {name: get(f"users/{login}")["id"] for name, login in MARKS.items()}}
    FILE.write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8", newline="\n")
