---
title: Test MCP with Inspector and Python
description: Compare direct calls, in-memory tests and separate processes. Write a Python test for three book lookups and inspect the same tool visually.
---
A learner reports that the library returns the wrong answer. We need to learn whether the problem is in the catalogue, the connection or the final sentence shown by the host. Change one thing at a time.

## Start with a known answer
Use the same fictional catalogue for every test. First run the function directly. Then run check.py in memory. Finally run pipe.py. A passing direct call and failing pipe test suggest checking the child command, current directory and message channel before rewriting the lookup.

Create test_school.py beside the example files. Use python -m unittest test_school to run it. The test runner creates a separate event loop for the asynchronous test. A failed comparison shows which expected value disagreed with the result.

## Trace the steps
```text
Function -> memory client -> stdio -> host display
```

## Try it in Python
```python
import unittest
from school import school
from mcp.client import Client

class LibraryTest(unittest.IsolatedAsyncioTestCase):
    async def test_counts(self):
        async with Client(school) as c:
            cases = [("Space", "2 available"),
                     ("Ocean", "0 available"),
                     ("Clouds", "Unknown title")]
            for title, expected in cases:
                with self.subTest(title=title):
                    result = await c.call_tool("copies", {"title": title})
                    self.assertEqual(result.content[0].text, expected)
```
Expect one passing test containing three cases. Temporarily change the expected Ocean count to one. The failure should name Ocean. Restore the expected zero after reading the report. A test that can fail for the right reason is easier to trust.

## What to watch for
For a visual check, use the official Inspector guide linked below. Choose stdio, enter the full path of your environment's Python as the command and the absolute school.py path as its argument. Connect, list tools, select copies and enter Ocean. Compare the returned text with your test.

## Teach it back
Draw a row of checkpoints and place a tick beside every passing test. If the first two pass but the third fails, circle the boundary between the last success and the first failure. Explain which evidence would move your investigation back to the catalogue.

## Quick interview check

**What if the tool menu is empty?**

Check whether you connected to the intended file and registered the functions before starting the runner.

## Practice at home
Add a blank title and a title with spaces around it. Predict both results first. Keep a short debugging diary with the failing layer and the smallest change that fixed it.

[Read the reference](https://modelcontextprotocol.io/docs/tools/inspector) · [Next lesson — Run HTTP locally and plan capacity](/notes/mcp/deployment/)
