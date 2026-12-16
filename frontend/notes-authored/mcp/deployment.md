---
title: Run HTTP locally and plan capacity
description: Start a local Streamable HTTP server, connect from another terminal and estimate how many classroom requests a worker can handle.
---
Thirty learners open a practice exercise together. Each wants a copy count. Starting a separate copy of the catalogue for every child may waste resources. Try a shared HTTP endpoint on one computer before planning any public deployment.

## Start a local endpoint
Create local_http.py beside school.py. The loopback address below keeps this practice endpoint on your own machine. Use only the fictional catalogue. The server has no authentication. Keep it private and stop it at the end of the lab.

Run python local_http.py in the first terminal. Keep that terminal open. Open another terminal in the same directory with the same interpreter. Duplicate check.py as remote_check.py and change the client line as shown in the comment.

## Trace the steps
```text
Local client -> endpoint -> worker -> catalogue
```

## Try it in Python
```python
from school import school

school.run(transport="streamable-http",
           host="127.0.0.1", port=8765)

# In remote_check.py replace the async with line with
#     async with Client("http://127.0.0.1:8765/mcp") as c:
```
Run python remote_check.py. Expect the same count, policy and prompt as before. Stop the first terminal with Ctrl+C. Repeat the client call. Connection failure now tells you the endpoint is unavailable. It says nothing about whether Ocean has copies.

## What to watch for
Suppose a worker handles one request at a time and each takes 0.2 seconds. Its ideal rate is five per second. Thirty simultaneous requests could take six seconds to finish sequentially. Measure real waiting times before adding workers. Store shared records outside individual processes so workers agree.

## Teach it back
Plot five completed requests per second on the board. Add ten incoming requests every second. The waiting line grows by five each second under this simplified model. Ask whether adding a second worker helps if the database can still handle only five requests each second.

## Quick interview check

**What must change before a public launch?**

Require encrypted connections, verified identities, per-record checks, origin validation and request limits. Measure errors and latency without collecting private arguments. Prepare a rollback to the previous working version.

## Practice at home
Draw a deployment with two workers and a shared catalogue. Decide how to stop accepting new work while a worker finishes existing calls. Explain why repeating a timed-out reservation could create two bookings.

[Read the reference](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) · [Next lesson — Build a multi-server LMS assistant](/notes/mcp/capstone/)
