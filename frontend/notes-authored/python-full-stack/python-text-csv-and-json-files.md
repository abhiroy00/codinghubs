---
title: Python Text, CSV and JSON Files
description: Read and write UTF-8 text, CSV and JSON in Python. Build an attendance importer that handles quoted fields, rejects bad rows and safely replaces a report.
---
## The idea in one sentence

**Text streams expose characters, CSV readers recover fields and JSON parsers rebuild structured values.**

## A practical example

A course name includes a comma. Splitting the input manually would invent a third field and shift the learner count into the wrong column.

**Study focus** — `File handling: read, write, append (text, CSV, JSON)`

Use Python 3.11 or later in a local practice environment.

```python
import csv, io, json
source = io.StringIO('name,count\n"AI, Core",3\n')
rows = list(csv.DictReader(source))
rows[0]["count"] = int(rows[0]["count"])
print(json.dumps(rows))
```

## How it works

The result is an array containing one object with name AI, Core and numeric count three. DictReader handles quoting but leaves values as strings until conversion.

### A closer look

Opening a file for writing can truncate the previous copy before the first new record is serialised. For a replaceable report, write a temporary file beside the target, close it, validate the result and then replace the old path. For append-only records use a documented format such as one JSON object per line. Two consecutive JSON arrays are not one valid JSON document.

## Choose a file format by the questions your reader will ask

A coordinator wants a spreadsheet containing one row per batch. A web application wants the same information as a list of named objects. An administrator wants a short history showing when each import finished. These three consumers can share a calculation while receiving different output formats.

| Format | Natural unit | Suitable example | Decision left to the developer |
| --- | --- | --- | --- |
| Plain text | Character sequence or line | A short activity log | Where one entry ends |
| CSV | Row with named columns | Attendance export | How to interpret each field |
| JSON | A structured value | API-compatible report | Which keys and types are allowed |

A file extension is a useful hint to readers. The parser and the actual content determine whether a file is valid. Changing the name of a CSV file to report.json does not reorganise its rows into JSON objects.

## Start with a controlled text-file experiment

The following program uses a temporary directory so repeated runs cannot replace a real attendance record. The context manager cleans up the temporary directory when the exercise finishes. Use the same idea for tests involving local files.

```python
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory() as directory:
    path = Path(directory) / "activity.txt"
    with path.open("w", encoding="utf-8") as stream:
        stream.write("Started\n")
    with path.open("a", encoding="utf-8") as stream:
        stream.write("Finished\n")
    with path.open("r", encoding="utf-8") as stream:
        print(repr(stream.readline()))
        print(repr(stream.read()))
        print(repr(stream.read()))
    print("Closed", stream.closed)
```

The first read returns the Started line with its newline. The next read consumes the remaining Finished line. A second read at the end returns an empty string. The stream has a current position. Reading advances that position. Reopening the file or seeking to the beginning lets a caller read it again.

Write mode creates a missing file or truncates an existing one. Append mode writes at the end and creates the file if necessary. Exclusive creation mode, spelled x, raises FileExistsError when the path already exists. Use that mode when an exercise must refuse to replace a report. Binary modes such as rb and wb work with bytes and do not accept a text encoding.

### Why specify UTF-8?

A text file stores encoded bytes. The word Python contains only ASCII characters, so many different encodings happen to decode it identically. Course titles, learner names and currency symbols can expose an incorrect assumption that remained invisible in the first test. Specify the intended encoding when opening both input and output. A visible replacement character is a reason to inspect the original encoding before discarding information.

## Reconstruct rows with the CSV parser

Consider the following input. The first course title contains a comma, and a note contains quoted speech. A CSV writer applies quoting rules to preserve field boundaries. Use newline handling appropriate for the csv module when reading or writing actual files.

```python
import csv
from io import StringIO

buffer = StringIO(newline="")
writer = csv.DictWriter(buffer, fieldnames=["course", "count", "note"])
writer.writeheader()
writer.writerow({"course": "AI, Core", "count": 3,
                 "note": 'Room "B"'})
writer.writerow({"course": "Web", "count": 0, "note": "Online"})
print(buffer.getvalue().strip())

buffer.seek(0)
rows = list(csv.DictReader(buffer))
print(rows[0]["course"])
print(repr(rows[1]["count"]))
```

The first course name comes back as AI, Core. The second count is the string "0". DictReader associates each cell with a heading, but it generally leaves the cell's business type to the application. Converting the text "0" to an integer preserves the distinction between a valid zero and a missing field.

A CSV row can contain a quoted line break. Counting physical lines with a simple loop can therefore overstate the number of records. For a row-level error message decide whether you want a logical record number or the reader's physical line number. Provide the relevant source filename alongside the chosen number so a coordinator can locate the issue.

## Build an importer with explicit rejection reasons

The following input contract requires exactly two columns named course and count in that order. Every course needs a nonempty name and every count must consist of ASCII digits. Rows with too many fields appear under a special extra key in DictReader. Short rows can contain None. Handle both before calling string methods.

```python
import csv
from io import StringIO

def import_batches(stream):
    reader = csv.DictReader(stream, strict=True)
    if reader.fieldnames != ["course", "count"]:
        raise ValueError("Expected course,count header")
    accepted, rejected = [], []
    for number, row in enumerate(reader, start=1):
        if None in row or None in row.values():
            rejected.append((number, "wrong column count"))
            continue
        name = row["course"].strip()
        count = row["count"].strip()
        if not name:
            rejected.append((number, "missing course"))
        elif not (count.isascii() and count.isdigit()):
            rejected.append((number, "invalid count"))
        else:
            accepted.append({"course": name, "count": int(count)})
    return accepted, rejected

data = 'course,count\n"AI, Core",3\nWeb,0\nSQL,-1\n,5\nPython,7,extra\n'
good, bad = import_batches(StringIO(data))
print(good)
print(bad)
assert sum(row["count"] for row in good) == 3
assert len(bad) == 3
```

The accepted rows are AI, Core and Web. The rejected records have logical positions three, four and five. The negative count violates the policy, the next record lacks a course and the last contains an extra column. A malformed header aborts the import because the program cannot reliably interpret any row without a column contract.

For a larger application, set appropriate bounds on file size, row count and numeric length. Handle malformed CSV syntax separately from a well-formed row with invalid business data. An import that returns some accepted rows also needs an explicit policy about whether partial acceptance is permitted.

## Write one complete JSON document

JSON objects map naturally to Python dictionaries with string keys. JSON arrays correspond to lists. A Python None becomes null, and boolean values become true or false. Standard JSON does not contain special representations for arbitrary Python objects such as Path or a database model instance. Convert those values deliberately before serialisation.

```python
import json

report = {"batches": good, "rejected": len(bad)}
text = json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False)
restored = json.loads(text)
print(restored["batches"][0]["course"])
print(type(restored["batches"][0]["count"]).__name__)
assert restored == report
```

Run the example after the importer. The output includes AI, Core and int. The round trip succeeds because the report uses compatible values. A tuple would return as a list, and a non-string dictionary key can change during serialisation. Treat the output shape as part of the public contract.

## Replace a snapshot without truncating the previous one first

A report updated every morning should remain readable if serialisation fails. Write a complete next version beside the destination, close it, read it back and replace the destination only after validation. The following teaching example assumes one writer in a private temporary directory.

```python
from pathlib import Path
from tempfile import TemporaryDirectory
import json

with TemporaryDirectory() as directory:
    root = Path(directory)
    final = root / "report.json"
    pending = root / "report.next"
    with pending.open("x", encoding="utf-8") as target:
        json.dump(report, target, ensure_ascii=False, allow_nan=False)
    assert json.loads(pending.read_text(encoding="utf-8")) == report
    pending.replace(final)
    with (root / "events.jsonl").open("a", encoding="utf-8") as log:
        log.write(json.dumps({"accepted": len(good)}) + "\n")
    print(final.exists(), pending.exists())
```

The result is True followed by False. The report now occupies the final path and the pending name has disappeared. This pattern reduces the risk of presenting an incomplete document. Multiple writers require unique temporary names and coordination. Crash durability and a matching audit entry across separate files require additional design. A database transaction may be more suitable when both facts must be committed as one unit.

**Interview follow-up. What is the difference between dump and dumps?** Dump writes to a file-like object, while dumps returns a string. Load reads a document from a stream and loads parses supplied text or supported bytes. An append-only JSON Lines file contains a separate document on each line, so read each line individually instead of calling load once on the entire history.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Text, CSV and JSON Files** | A quoted comma creates another column | Use a CSV parser with newline handling |
| [Python Modules, Packages and pip](/notes/python-full-stack/python-modules-packages-and-pip/) | Importing a helper starts the program | Separate startup from module definitions |
| [Python Exceptions and Cleanup](/notes/python-full-stack/python-exceptions-and-cleanup/) | All failures have one label | Catch the narrow exception at the conversion boundary |

## Interview question

**When does an existing file lose its contents?**

Opening in write mode truncates it. Append preserves prior text, while read mode leaves it unchanged.

## Practice exercise

Replace StringIO with a UTF-8 file opened using with and newline="". Write one JSON snapshot and append a separate audit line.

### Check your solution

After two imports the snapshot should still parse as one JSON document. The audit file should contain two separate records, and the quoted course title should remain intact.

## Key takeaways

- Use a CSV parser with newline handling.
- Text streams expose characters, CSV readers recover fields and JSON parsers rebuild structured values.

**Next:** [Python Exceptions and Cleanup](/notes/python-full-stack/python-exceptions-and-cleanup/).
