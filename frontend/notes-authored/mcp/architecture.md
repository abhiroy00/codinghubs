---
title: Host, client and server roles
description: Follow a question through a study app, a client and a library server. Learn how discovery works and what each component needs to know.
---
A teacher wants a single study app that can answer both library and timetable questions. Should the library receive every detail of a timetable conversation? Draw the boundaries before deciding what data to send.

## Follow one question
The host is the application the learner uses. It manages the conversation and decides which operations are allowed. Inside it a client handles communication with a particular server. A server offers capabilities, meaning features it supports. It can consult another service or read its own small dictionary.

Imagine the learner asks for a count of Space books. The host only needs to send the title to the library. The server has no reason to see a private chat about marks. A second client can talk to the timetable independently.

## Trace the steps
```text
Host -> selected client -> permitted server -> data
```

## Classroom walkthrough
```text
Learner -> Study app (host)
             |-- Client A -> Library -> catalogue
             |-- Client B -> Timetable -> calendar

Client A -> tools/list -> copies
Client A -> tools/call -> 2 available
```
Read the two lower lines like a menu and an order. Listing shows what is offered. Calling asks for one job. A server can advertise tools without exposing its database directly. Both clients live inside the same application in this drawing.

## What to watch for
In the 2026 edition a server implements server/discover to describe versions and capabilities. A client can ask for that information. It can then list individual tools. Older editions start a session with initialize. Do not combine both flows into one mandatory sequence.

## Teach it back
Ask one child to play two clients using different coloured envelopes. Ask another to play the host. If the timetable envelope reaches the library, pause and correct the routing before opening it. Every service should receive only the information needed for its own task.

## Quick interview check

**If the timetable is offline, can the library still answer?**

Yes, if its own data is available and the host lets those independent operations proceed separately.

## Practice at home
Give four students the roles of learner, host, client and server. Pass a title down the line and a count back. Repeat with a private phone number on the original question. Decide where to remove it.

[Read the reference](https://modelcontextprotocol.io/docs/learn/architecture) · [Next lesson — Prepare a Python MCP workspace](/notes/mcp/setup/)
