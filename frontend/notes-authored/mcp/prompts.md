---
title: Create a reusable revision prompt
description: Design a reusable quiz template with a choice of two topics. Trace what the client receives and where a teacher or model takes over.
---
A teacher wants to help children practise without giving away answers immediately. Each lesson should start with a question, wait for a guess and then offer a hint. Only the topic changes.

## Make a reusable instruction
A prompt is a template for messages an application can show or send to a model. A learner might choose it from a menu. A resource provides information, a tool performs a job and a prompt prepares a conversation. Choosing a template does not guarantee that a model will follow every instruction.

Place this function in school.py above the final guard. The short list of topics keeps the activity focused. The host will be able to request a prepared message even if the computer has no AI model installed.

## Trace the steps
```text
Chosen topic -> template -> message -> teacher
```

## Try it in Python
```python
@school.prompt()
def quiz(topic: str) -> str:
    """Prepare one revision question."""
    if topic not in ("Space", "Ocean"):
        return "Choose Space or Ocean."
    return f"Ask one question about {topic}. Wait for my guess."
```
The parameter is a piece of text supplied by the learner. The pair inside parentheses lists accepted subjects. An unexpected topic gets a choice instead of being copied into the instruction. With Space the returned message begins Ask one question about Space.

## What to watch for
The client can use prompts/list to discover templates and prompts/get to obtain messages. Fetching a prompt does not run a quiz. The host chooses whether to display those words, pass them to a model or let a teacher lead the activity. Keep the answer key separate if students should attempt the problem first.

## Teach it back
Have one learner choose a topic and another read the prepared message. A third person plays the teacher and writes the actual question. Compare the message and the question on the board. Their different jobs explain why fetching a prompt alone cannot grade an answer.

## Quick interview check

**Where is the generated science question?**

There is no generated question yet. We prepared a request for one. A teacher can now read it and ask why the Moon appears bright.

## Practice at home
Create a second prompt called hint. Ask for one clue about a fixed subject without revealing the answer. Pair up and try both prompts with the same topic. Record the difference in the messages.

[Read the reference](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts) · [Next lesson — Run a Python MCP client](/notes/mcp/client/)
