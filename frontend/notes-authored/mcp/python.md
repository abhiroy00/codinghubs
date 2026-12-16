---
title: Python functions and dictionaries
description: Write your first catalogue lookup with Python strings, keys, a loop and a function. Trace each line using three sample book titles.
---
A librarian keeps looking through a long list to answer the same question. Give each book a label and use Python to find the matching count. You can try this in a Python 3.12 editor or trace it on paper.

## Build a tiny catalogue
A dictionary stores pairs. The key is the label you look up. The value is the information beside that label. Here the keys are strings, which means text inside quotes. The values are whole numbers called integers. A function groups steps under a name so you can repeat the lookup with different titles.

Create a file called shelf.py. Type the lines below. Keep four spaces before the lines inside the function. Python uses those spaces to decide which instructions belong together.

## Trace the steps
```text
Raw title -> clean key -> membership check -> count
```

## Try it in Python
```python
books = {"Space": 2, "Ocean": 0}

def copies(title: str) -> str:
    key = title.strip()
    if key not in books:
        return "Unknown title"
    return f"{books[key]} available"

for name in [" Space ", "Ocean", "Clouds"]:
    print(copies(name))
```
The loop visits each name once. Strip removes spaces at the ends. The membership check protects the lookup. Return hands a string back to the caller. The letter f lets us put a calculated value inside braces. Expect three lines, in order, reading 2 available, 0 available and Unknown title.

## What to watch for
The hint str tells readers what kind of value we intend to accept. Plain Python does not enforce that hint on its own. Later the SDK uses hints to describe a tool to clients. Avoid testing whether the count is truthy because Python treats zero as false.

## Teach it back
Draw three columns for the original text, the cleaned text and the answer. Put an empty string in the first column. Trace it through every step. Our first version calls it unknown. Later we will give a more helpful message for a blank question.

## Quick interview check

**Why does lowercase space give an unknown title?**

Dictionary keys match exactly. Strip removes surrounding spaces but leaves letter case alone.

## Practice at home
Make a personal notes assistant. Replace the book counts with short definitions for two science terms. Change the final return to give the definition. Try an unknown word and record the response.

[Read the reference](https://docs.python.org/3/tutorial/datastructures.html) · [Next lesson — Read JSON and match RPC replies](/notes/mcp/messages/)
