"""Rebuild the downloadable practice site and tests from the published lessons."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
site = root / "playwright-classroom"
lessons = root / "notes-authored" / "playwright"
files = {}
for name in ("conftest.py", "START-HERE.txt", "requirements.txt", "site/index.html",
             "site/rules.html", "site/tip.html", "site/reading.txt", "site/counts.json"):
    files[name] = (site / name).read_text(encoding="utf-8")
for lesson in sorted(lessons.glob("*.md")):
    source = lesson.read_text(encoding="utf-8")
    if "```python\n" in source:
        code = source.split("```python\n", 1)[1].split("```", 1)[0]
        if "def test_" in code:
            files[f"test_{lesson.stem}.py"] = code

with ZipFile(root / "public" / "playwright-classroom.zip", "w") as pack:
    for name, data in files.items():
        if name.endswith(".py"):
            compile(data, name, "exec")
        pack.writestr(ZipInfo("book-club/" + name), data, compress_type=ZIP_DEFLATED)
