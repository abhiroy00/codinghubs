---
title: Read library rules as a resource
description: Publish the school lending policy at a stable resource URI. Compare reading a notice with requesting a change to a library record.
---
Three learners ask how long they can keep a book. A teacher wants all three to see the same written policy. We can give that short document a permanent address inside our server.

## Give information a name
An MCP resource is information a client can read using a URI. A URI is an identifier that tells the client which item it wants. Think of a shelf label. The shelf can stay in the same place even when the librarian replaces an old notice with a new one.

Add the following block above the guard in school.py. Copy the address carefully. The word school is a custom scheme in this example. Your web browser does not need to understand it because our MCP server handles the read.

## Trace the steps
```text
Resource address -> read -> policy text
```

## Try it in Python
```python
@school.resource("school://library/rules")
def rules() -> str:
    """Display the public lending policy."""
    return "Borrow one book for seven days."
```
The decorator associates an address with a function. The function needs no arguments because there is only one policy here. It returns one sentence. A client can use resources/list to find entries and resources/read to fetch the contents of this address.

## What to watch for
A resource can be generated when requested. A timetable might be calculated every morning. When a class asks whether a rule is current, check the source and its revision. A remembered answer from yesterday might be wrong. Public library rules and private learner records should have different access checks.

## Teach it back
Give the class two paper notices with different addresses. Change only the words on one notice. Ask which client request must change. The address stays the same. A client holding an older copy may still need to fetch the notice again before answering.

## Quick interview check

**Should a request to reserve a book be a resource read?**

No. A reservation changes a record. Give that job a clearly named tool, check permission and ask for confirmation before making the change.

## Practice at home
Build a personal study notebook using two resources. Give maths and science different addresses and one short definition each. Ask a partner to choose an address without knowing the function names. Explain why keeping addresses stable helps the client.

[Read the reference](https://modelcontextprotocol.io/specification/2026-07-28/server/resources) · [Next lesson — Create a reusable revision prompt](/notes/mcp/prompts/)
