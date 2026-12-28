"""Adds everyone who asked for a star to visitors.json. The workflow in .github/workflows/star.yml runs it.

It reads open issues as JSON from standard input and prints the numbers of the ones it dealt with.
Only the GitHub name and account number of whoever opened the issue are used. Nothing they typed ends up in the picture.
"""
import json
import re
import sys
from pathlib import Path

FILE = Path(__file__).with_name("visitors.json")
TITLE = "Add my star"

guests, done = json.loads(FILE.read_text(encoding="utf-8")), []
for issue in sorted(json.load(sys.stdin), key=lambda i: i["number"]):
    name = issue["user"]["login"]
    if "pull_request" in issue or issue["title"].strip().lower() != TITLE.lower():
        continue
    if re.fullmatch(r"[A-Za-z0-9](?:-?[A-Za-z0-9]){0,38}", name) and name.lower() not in map(str.lower, guests):
        guests[name] = issue["user"]["id"]
    done.append(str(issue["number"]))
FILE.write_text(json.dumps(guests, indent=1) + "\n", encoding="utf-8", newline="\n")
print(" ".join(done))
