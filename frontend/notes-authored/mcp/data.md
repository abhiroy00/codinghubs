---
title: Query SQLite and read weather data
description: Use a parameterised SQLite query to fetch a book count and practise reading a weather API response from a local JSON sample.
---
A librarian wants to keep the same copies tool when the data moves to a database. The sports teacher wants a weather assistant too. Both need a small translation step between an outside record and a classroom answer.

## Read a single row
SQLite is a database included with standard Python builds. A table holds rows of related information. Here each title is a unique key. Save this example as data_lab.py. The special memory address keeps the exercise temporary, so each run starts with an empty catalogue.

An API may return JSON with fields chosen by its provider. We use a saved example response so the class can practise during an internet outage. It represents a fictional reading. Never describe it as today's weather.

## Trace the steps
```text
Question -> fixed query -> row -> labelled answer
```

## Try it in Python
```python
import sqlite3
import json

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE books(title TEXT PRIMARY KEY, n INTEGER)")
db.execute("INSERT INTO books VALUES (?, ?)", ("Ocean", 0))

def lookup(title):
    row = db.execute("SELECT n FROM books WHERE title = ?",
                     (title,)).fetchone()
    return "Unknown title" if row is None else f"{row[0]} available"

print(lookup("Ocean"))
print(lookup("Clouds"))
db.close()
sample = json.loads('{"city":"Pune","temp_c":27}')
print(sample["city"], sample["temp_c"], "C")
```
The question mark holds a value supplied separately. The comma creates a one-item tuple. Fetchone gives one row or None. Expect 0 available, Unknown title and Pune 27 C. Closing the temporary database ends this exercise.

## What to watch for
For an MCP SQL assistant, put the lookup inside a narrow tool. Open the connection inside the operation and close it afterwards. For live weather use a fixed approved service, a timeout and a timestamp. Validate units before reporting a reading.

## Teach it back
Write a temperature without its unit and ask two learners to interpret it. Compare their answers. A number alone loses meaning when two systems use different units. Repeat with an attendance count and ask whether the count describes lessons attended or lessons missed.

## Quick interview check

**Why avoid accepting arbitrary query text?**

The learner needs one count. A predefined query restricts the operation and separates values from database instructions.

## Practice at home
Add a second city fixture without a temperature. Return reading unavailable instead of inventing zero. Explain how the two missing cases resemble each other.

[Read the reference](https://docs.python.org/3/library/sqlite3.html) · [Next lesson — Connect a question to a tool](/notes/mcp/host/)
