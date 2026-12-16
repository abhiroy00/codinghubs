---
title: Connect a question to a tool
description: Build a practice host that checks a proposed action against a learner's choice before sending a request to the library server.
---
A learner types How many copies of Space are left? A model might suggest a tool call. How can the study app decide whether that suggestion actually belongs to the question? Start with a predictable host that you can inspect.

## Separate suggestion from execution
A host can show a model the tool names, descriptions and input shapes. The model may propose a name and arguments. The host must decide what the learner asked for and which actions are allowed. A server still needs to check access independently.

Use a small menu to represent an explicit choice. Copy check.py to assistant.py. Replace the contents inside async with with these lines, keeping the indentation. This exercise simulates the decision a host makes. No model sends data anywhere.

## Trace the steps
```text
Question -> proposed call -> policy -> tool -> evidence
```

## Try it in Python
```python
        title = input("Choose Space or Ocean: ").strip()
        suggestion = {"name": "copies", "title": title}
        if suggestion["name"] != "copies":
            print("Unsupported action")
            return
        if title not in ("Space", "Ocean"):
            print("Choose a listed book")
            return
        reply = await c.call_tool("copies", {"title": title})
        print(title, reply.content[0].text)
```
Type Space and expect Space 2 available. Type Clouds on a second run. The host stops before contacting the tool. A direct call in an earlier lesson returned Unknown title. These are two different places where a decision can happen.

## What to watch for
With a real model, validate the suggested title against the learner's chosen title too. Send only the required fields. Return evidence to the model for wording, then compare the final count with the original reply. A pleasant sentence can still misstate a number.

## Teach it back
Give the class a request for Ocean paired with a proposed call for Space. Both titles exist. Ask why checking only the list of valid titles would miss the error. Match the requested and proposed titles before calling the tool or ask the learner to clarify.

## Quick interview check

**Does a valid tool name prove the learner requested it?**

No. A menu describes what is possible. The host must connect the proposed operation to the current request.

## Practice at home
Design a customer support assistant for fictional order codes. Offer status lookup and stop there. Write the response when a customer asks for a refund requiring a human decision.

[Read the reference](https://modelcontextprotocol.io/docs/learn/architecture) · [Next lesson — Plan a bounded agent loop](/notes/mcp/agents/)
