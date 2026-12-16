---
title: Compare stdio and Streamable HTTP
description: Launch your school server in a separate Python process. Compare local pipes with HTTP and learn where to send diagnostic messages.
---
Yesterday one program played both roles. Today the catalogue runs in its own process, a separate running program. Can the same client still find the same books? Change just the connection and compare the evidence.

## Move the server into a child process
Standard input and standard output are two channels that programs can use to receive and send text. The short name is stdio. The client starts the child and exchanges messages through pipes. A pipe passes bytes between two processes on the same computer.

Save this as pipe.py beside school.py. Start it from that directory. Do not start another server manually. Using the current Python executable makes both processes use the same installed SDK.

## Trace the steps
```text
Client process <-> pipes <-> server process
```

## Try it in Python
```python
import asyncio
from mcp.client import Client
import sys
from mcp.client.stdio import StdioServerParameters
server = StdioServerParameters(
    command=sys.executable, args=["school.py"]
)

async def main():
    async with Client(server) as c:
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
Expect the same four visible results as check.py after the version line. The client launches school.py this time. Its main guard runs. Keep debugging prints out of the server's standard output because that channel carries protocol messages. Send diagnostics to standard error.

## What to watch for
Streamable HTTP lets clients send requests to an HTTP endpoint. Each request carries its own protocol information in the current edition. An HTTP server can serve different clients, so identity checks matter. A transport carries a message while the method inside still identifies the job.

## Teach it back
Draw one channel for requests and one for replies. Add a third arrow for diagnostic messages. Ask which arrow receives a friendly opening message printed by the server. Sending it down the reply pipe can confuse the reader before the first real answer arrives.

## Quick interview check

**What if school.py is missing?**

The child cannot start. Fix the file path before changing the copies tool or its inputs.

## Practice at home
Compare the two client files side by side. Mark the lines that changed and the calls that stayed identical. Draw a box around each process and label the direction of the two pipes.

[Read the reference](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) · [Next lesson — Query SQLite and read weather data](/notes/mcp/data/)
