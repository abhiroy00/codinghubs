---
title: A library request on paper
description: Play a library game with numbered slips. Match replies to questions and explain the difference between an empty shelf and a missing title.
---
Meera asks whether she can borrow Space. The class assistant needs a shelf count. Before opening a laptop, give one child a catalogue card and another a question slip.

## Play the message game
Write Space and 2 on the catalogue card. Keep the card hidden from the questioner. Agree on three boxes for every slip. The first holds a ticket number. The second names the job. The third holds the book title. A reply carries the same ticket number so two people can ask questions without mixing up answers.

The catalogue is the source of the facts. The message supplies context, meaning information that helps answer this particular question. In MCP a tool is an operation the app can ask a server to perform. Our first tool only looks up copies. Returning a count never reserves a book.

## Trace the steps
```text
Question -> numbered slip -> catalogue -> matching reply
```

## Classroom walkthrough
```text
Ticket 7  -> copies(Space) -> 2 available
Ticket 8  -> copies(Clouds) -> unknown title
Ticket 9  -> copies(Ocean) -> 0 available
```
Add Ocean with zero copies to the hidden card before playing. Read the last two replies carefully. Zero means the catalogue knows this title. Unknown means the question could not be answered from these records.

## What to watch for
These slips are a classroom sketch. Real MCP messages have exact field names. Start with the meaning first. If a learner says Clouds has zero copies, ask them to point to its row on the hidden card. There is no such row.

## Teach it back
Hide one slip and ask the class what happened. A missing reply is a fourth outcome. It should lead to a message saying the lookup did not finish. It must never be recorded as zero, an unknown title or a successful reservation.

## Quick interview check

**Can we tell Meera that Space is reserved?**

No. We only checked availability. A reservation would require a separate operation, the right permission and a successful reply.

## Practice at home
Swap roles. Send two slips with different ticket numbers and return the replies in reverse order. Add a title containing two words. Explain how you matched each answer and what the assistant should say when a record is missing.

[Read the reference](https://modelcontextprotocol.io/docs/learn/architecture) · [Next lesson — Python functions and dictionaries](/notes/mcp/python/)
