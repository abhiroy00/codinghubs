---
title: Build a multi-server LMS assistant
description: Combine a library tool with an academy resource in one Python app. Practise explaining access checks, partial failures and source attribution.
---
A Coding Hub learner asks whether a book is available and which lesson explains it. Two teams own those answers. The library handles copies and the academy owns approved lessons. Build one assistant that keeps those sources separate.

## Connect two servers
Create final.py beside school.py. Reuse the existing school object. A second server holds a short approved lesson. In this exercise both run in memory so every learner can practise without hosting fees. Keep separate client objects even when the servers share a computer.

Before running, sketch two arrows leaving the host. Label one with the title Space and one with the address of the astronomy lesson. Neither service needs the entire chat. In production each checks the learner's access independently.

## Trace the steps
```text
Study app -> library count + approved lesson -> cited reply
```

## Try it in Python
```python
import asyncio
from mcp.server import MCPServer
from mcp.client import Client
from school import school

academy = MCPServer("Academy")

@academy.resource("lesson://science/space")
def space() -> str:
    return "Gravity keeps the Moon in orbit."

async def main():
    async with Client(school) as library, Client(academy) as lessons:
        count = await library.call_tool("copies", {"title": "Space"})
        uri = "lesson://science/space"
        page = await lessons.read_resource(uri)
        print("Space", count.content[0].text)
        print(page.contents[0].text, uri)

asyncio.run(main())
```
Expect Space 2 available followed by the gravity sentence and its source. Ask a partner to underline which server supplied each fact. If both servers offer a search tool, keep an internal pair of server identity and tool name to avoid ambiguous routing.

## What to watch for
For an interview, explain what happens when only the lesson server fails. Preserve the verified count, label the unavailable lesson and avoid guessing its content. Apply a deadline to each dependency. Cache only when the advertised scope and lifetime permit reuse. Separate learner-specific results.

## Teach it back
Give one point for each correct fact, one for naming the source and one for clearly stating what is missing. Deduct a point for an invented answer. Repeat with a different learner account to show why a cached answer for the first learner needs careful handling.

## Quick interview check

**How would you grade this assistant?**

Check factual accuracy, source attribution, access decisions and behavior during partial failure. Measure time to answer across many runs, including the slowest cases.

## Practice at home
Present a two minute demo. Include an unknown book, a denied lesson and a stopped server. Submit a diagram, your test results and one decision you would change for a thousand learners.

[Read the reference](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
