---
title: Build a calculator MCP server
description: Turn an addition function into a working MCP tool with Python decorators and type hints. Check the result before connecting a client.
---
The school shop sells two pencils in the morning and three in the afternoon. Our first server will add those counts. Start with a job whose answer you can check without trusting any software.

## Register one small function
Create school.py inside mcp-school. A server object keeps track of what the program offers. A decorator is a line starting with an at sign that gives Python instructions about the function immediately below it. Here it registers the function as a tool.

Use the environment interpreter from the setup lesson. Save this entire file. In the next three lessons, insert new functions above the final if block so Python registers every feature before the server starts waiting.

## Trace the steps
```text
Input numbers -> registered add function -> sum
```

## Try it in Python
```python
from mcp.server import MCPServer

school = MCPServer("School")

@school.tool()
def add(a: int, b: int) -> int:
    """Add two whole numbers."""
    return a + b

if __name__ == "__main__":
    school.run()
```
The import brings in the server class. School is its display name. The two int hints describe the inputs. The arrow describes the result. The sentence inside triple quotes explains the job. The final guard starts the server only when you run this file directly.

## What to watch for
Run python -c "from school import add; print(add(2, 3))" from the same folder. Expect 5. This checks the arithmetic only. Running python school.py instead opens a local message channel and waits. A quiet terminal is normal. Stop it with Ctrl+C before continuing. The client lesson will test the actual protocol.

## Teach it back
Try adding a negative number on paper. The contract permits integers, so adding minus one to three gives two. A shop might require a different rule for sold quantities. Ask learners where they would reject a negative sale while keeping a general calculator useful.

## Quick interview check

**Why keep the final guard?**

A test can import the server object without starting a second waiting process. This makes the same file useful for both practice and automated tests.

## Practice at home
Add a multiply tool with its own description. Predict the result for 4 and 0. Call it directly and explain why putting the function below school.run would delay its registration.

[Read the reference](https://py.sdk.modelcontextprotocol.io/) · [Next lesson — Design a book lookup tool](/notes/mcp/tools/)
