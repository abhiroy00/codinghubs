---
title: Run a Python MCP client
description: Connect to your school server in memory. Discover tools, request a book count, read a resource and fetch a quiz prompt in one Python program.
---
Our school.py now has two tools, a resource and a prompt. We need a learner on the other side of the conversation. A client can exercise all four features before we involve a language model.

## Start inside one process
Create check.py beside school.py. The client below talks to the server in memory. That means both sides live inside one Python program. This removes the need to manage a second terminal and lets us test the messages separately from network configuration.

An async function can pause while waiting for a reply. Await tells Python exactly where the wait happens. The async with block opens the client and closes it when the work ends, even if something fails.

## Trace the steps
```text
Open client -> list tools -> request -> inspect -> close
```

## Try it in Python
```python
import asyncio
from mcp.client import Client
from school import school

async def main():
    async with Client(school) as c:
        print(c.protocol_version)
        menu = await c.list_tools()
        print([t.name for t in menu.tools])
        result = await c.call_tool("copies", {"title": "Ocean"})
        print(result.content[0].text)
        page = await c.read_resource("school://library/rules")
        print(page.contents[0].text)
        task = await c.get_prompt("quiz", {"topic": "Space"})
        print(task.messages[0].content.text)

asyncio.run(main())
```
Run python check.py. Look for add and copies in the menu, then 0 available, the seven day policy and a request for a Space question. The first item has index zero. Tools, resources and prompts each use a different response container.

## What to watch for
This short program assumes the example always returns text. A real host should check errors, empty results and content types first. If you see an import error, check the names of both files and confirm the editor uses the environment you created.

## Teach it back
Cover the three output lines and ask learners to match each operation to its container. The tool has content, the resource has contents and the prompt has messages. A spelling error here can cause a Python attribute error even when the server completed its job.

## Quick interview check

**Why is school.run absent from check.py?**

The in-memory client manages the server for this test. Starting the blocking runner would prevent the test from reaching its calls.

## Practice at home
Add an awaited call for add with a equal to two and b equal to three. Print the result and compare it with the direct Python test.

[Read the reference](https://py.sdk.modelcontextprotocol.io/) · [Next lesson — Compare stdio and Streamable HTTP](/notes/mcp/transports/)
