---
title: Python Core, OOP and File Handling
description: Build a Python job application tracker with collections, functions, classes, generators and JSON. Trace duplicate entries and handle invalid records.
---
A placement cell receives a CSV file from two coordinators. Both have recorded the same application. Counting rows inflates the placement report. Start by deciding what makes two applications identical. A student can apply for several jobs, so use the pair of student ID and job ID.

## Set up a repeatable Python workspace

Install Python 3.11 or later and select the project interpreter in VS Code or PyCharm. Save the example below as `tracker.py`. From the project directory run these commands on Windows.

```bash
py -m venv .venv
.venv\Scripts\python -m pip install mypy
.venv\Scripts\python tracker.py
.venv\Scripts\python -m mypy tracker.py
.venv\Scripts\python -m pip freeze > requirements.txt
```

On Linux or macOS use `python3` to create the environment and `.venv/bin/python` thereafter. A virtual environment isolates installed packages. Freezing captures indirect dependencies too. Test installation in a clean environment before sharing. Move parsing into `tracker/parsing.py` with an `__init__.py` in the package directory and import it with `from tracker.parsing import parse` when the script grows.

## Choose types that preserve meaning

Keep `"007"` as a string because converting to an integer loses the leading zeros. Use an int for a count, a float for an approximate ratio and a bool for an eligibility flag. A missing score can be `None`, the sole value of NoneType. Test `score is None` before comparison because zero is a real score.

`7 // 3` gives two full groups and `7 % 3` leaves one person. Logical `and` short-circuits, so `total > 0 and passed / total >= 0.5` avoids division by zero. Bitwise `flags & 4` tests a particular bit in an integer mask. It answers a different question from `flags and 4`.

## Trace a generator one record at a time

```python
import re

def unique_keys(rows: list[str]):
    seen: set[tuple[str, str]] = set()
    for line in rows:
        fields = line.strip().upper().split(",")
        if len(fields) != 2:
            continue
        student, job = fields
        if not re.fullmatch(r"S[0-9]{3}", student) or not job:
            continue
        key = (student, job)
        if key in seen:
            continue
        seen.add(key)
        yield key

keys = list(unique_keys(["s007,dev", "S007,DEV", "S007,QA"]))
print([f"{s[1:]} applied to {j}" for s, j in keys])
```

The first yield pauses the function with one tuple in its set. The second row normalises to that same tuple. The final row supplies a different job, so the list comprehension produces `007 applied to DEV` and `007 applied to QA`. Slicing starts at index one. A dictionary comprehension such as `{key: "new" for key in keys}` adds a status. The set still grows with distinct applications even though the generator streams results.

## Functions, loops and scope

Use `if`, `elif` and `else` for mutually exclusive outcomes. A `for` loop consumes records, while a `while` loop suits retries with a fixed limit. `break` ends the loop, `continue` skips a record and `pass` leaves an empty branch in place.

In `def report(*rows, limit=10, **options)`, extra positional arguments become a tuple and named options become a dictionary. Avoid a shared mutable default. Use `None` and allocate a fresh list inside. A lambda such as `lambda pair: pair[1]` can supply a sorting key. `map` transforms values, `filter` selects them and `functools.reduce` combines them into an accumulator. Prefer `sum` for ordinary totals.

A local counter disappears on return unless a nested function captures it. Such a closure can use `nonlocal` to rebind the enclosing counter. `global` targets the module namespace and can accidentally mix separate imports.

## Design a small object model

Let an ApplicationBatch initialise private-by-convention `_keys` in `__init__`. Expose a computed count with `@property` and make `__len__` return its size. Use `__str__` for a friendly report, `__repr__` for debugging and `__eq__` for explicit value equality. Instances each need their own set.

Encapsulation keeps validation near mutation. An abstract exporter defines `write(rows)`. CSV and JSON exporters can inherit that contract and implement different formats. Calling the same method on either is polymorphism. A function decorator can time exports using a wrapper, while a class decorator can register an exporter when the class is defined.

## Import safely and test the result

Use `with open(path, encoding="utf-8", newline="") as source` and `csv.reader(source)` for real CSV with quoted commas. A context manager closes the file even on failure. Use read mode for input, write mode for a fresh JSON snapshot with `json.dump` and append mode for a line-oriented log. Appending two JSON arrays does not create one valid document.

Raise a custom InvalidRow exception for malformed records. Catch that exception around parsing, put successful writes in `else` and cleanup in `finally`. Type hints let mypy catch mismatched calls before execution. They do not validate external files.

**Assignment** Extend the job board importer to report rejected rows separately. Given the three sample rows plus a blank line, expect two accepted, one duplicate and one invalid. Explain why importing the same file tomorrow still needs a database uniqueness constraint.

## Lessons in this module

1. [Python Setup and Running Scripts](/notes/python-full-stack/python-setup-and-running-scripts/)
2. [Python Variables and Data Types](/notes/python-full-stack/python-variables-and-data-types/)
3. [Python Operators and Precedence](/notes/python-full-stack/python-operators-and-precedence/)
4. [Python Strings and Slicing](/notes/python-full-stack/python-strings-and-slicing/)
5. [Python Collections and Lookups](/notes/python-full-stack/python-collections-and-lookups/)
6. [Python if, elif and else](/notes/python-full-stack/python-if-elif-and-else/)
7. [Python for and while Loops](/notes/python-full-stack/python-for-and-while-loops/)
8. [Python Function Arguments](/notes/python-full-stack/python-function-arguments/)
9. [Lambda, Map, Filter and Reduce](/notes/python-full-stack/lambda-map-filter-and-reduce/)
10. [Python Scope and Closures](/notes/python-full-stack/python-scope-and-closures/)
11. [Python Modules, Packages and pip](/notes/python-full-stack/python-modules-packages-and-pip/)
12. [Python Text, CSV and JSON Files](/notes/python-full-stack/python-text-csv-and-json-files/)
13. [Python Exceptions and Cleanup](/notes/python-full-stack/python-exceptions-and-cleanup/)
14. [Python Classes and Objects](/notes/python-full-stack/python-classes-and-objects/)
15. [Inheritance and Polymorphism](/notes/python-full-stack/inheritance-and-polymorphism/)
16. [Python Dunder Methods](/notes/python-full-stack/python-dunder-methods/)
17. [Generators and Context Managers](/notes/python-full-stack/generators-and-context-managers/)
18. [Python Decorators and Properties](/notes/python-full-stack/python-decorators-and-properties/)
19. [Python Regular Expressions](/notes/python-full-stack/python-regular-expressions/)
20. [Python venv and pip freeze](/notes/python-full-stack/python-venv-and-pip-freeze/)
21. [Python Type Hints and mypy](/notes/python-full-stack/python-type-hints-and-mypy/)

**Next:** [Python Setup and Running Scripts](/notes/python-full-stack/python-setup-and-running-scripts/).
