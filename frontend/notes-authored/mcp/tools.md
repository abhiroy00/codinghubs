---
title: Design a book lookup tool
description: Build a library assistant that handles spaces, blank questions and unavailable books. Practise turning a Python function into a clear tool contract.
---
A child asks for Ocean. The librarian knows that every copy is out. Another child asks for Clouds, which has never been added. Both children leave empty-handed, but the assistant should give different explanations.

## Describe the contract
A tool contract tells a caller the name, the expected inputs and what the answer means. A schema describes the shape of those inputs. The SDK builds an input schema from Python type hints. A string field can still contain spaces only, so we also need a rule about useful titles.

Insert this block in school.py above the final guard. Keep the calculator code. This is the first part of our school library assistant. Everything it reads is invented for this exercise.

## Trace the steps
```text
Title -> validation -> known or missing -> answer
```

## Try it in Python
```python
books = {"Space": 2, "Ocean": 0}

@school.tool()
def copies(title: str) -> str:
    """Check available copies by exact book title."""
    key = title.strip()
    if not key:
        return "Please supply a title"
    if key not in books:
        return "Unknown title"
    return f"{books[key]} available"
```
Read from top to bottom. The decorator exposes the lookup. Strip cleans the input. The first return handles an empty question. The second deals with missing records. The last formats the known count. Try copies with Ocean to see 0 available.

## What to watch for
A blank string passes a basic text type check. Returning a helpful sentence is our classroom choice. A larger application could return structured fields for status and count so the host never has to guess meaning from English text. Avoid returning an entire catalogue to answer a question about one title.

## Teach it back
Draw two columns labelled valid text and known book. Put Clouds in the first column only. Put Ocean in both columns. Leave a blank input outside both. This makes the distinction between input validation and checking the actual catalogue visible to the class.

## Quick interview check

**Does listing copies change a book count?**

No. Even calling this particular tool only reads data. Other tools might make changes, so inspect their purpose before approving a call.

## Practice at home
Build an attendance assistant using imaginary class codes and aggregate counts. Check that a class with zero attendees remains different from a class that has no record. Keep personal details out of the exercise.

[Read the reference](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) · [Next lesson — Read library rules as a resource](/notes/mcp/resources/)
