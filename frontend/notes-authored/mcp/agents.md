---
title: Plan a bounded agent loop
description: Follow an agent as it checks books in order, skips repeated suggestions and stops when it finds a copy or reaches its call limit.
---
A teacher wants a book with at least one copy. A first lookup finds Ocean empty. Instead of giving up immediately, the assistant can try Space. How many attempts should we allow before it asks for help?

## Decide when to stop
An agent uses the outcome of one step to choose another. The loop needs a goal, a limited set of allowed actions and a stopping rule. A model can suggest the next action. We start with fixed choices so a learner can predict every branch before running it.

Copy check.py to agent.py and replace the body of the client block. We limit the list to two suggestions and ignore duplicate titles. This is a teaching policy, separate from the MCP message rules.

## Trace the steps
```text
Goal -> choose -> observe -> stop or retry
```

## Try it in Python
```python
        choices = ["Ocean", "Space", "Clouds"]
        visited = set()
        for title in choices[:2]:
            if title in visited:
                continue
            visited.add(title)
            reply = await c.call_tool("copies", {"title": title})
            text = reply.content[0].text
            print(title, text)
            count = text.split()[0]
            if count.isdigit() and int(count) > 0:
                print("Suggest", title)
                break
        else:
            print("Ask the librarian")
```
Ocean returns zero. The loop continues. Space returns two. Break leaves the loop and skips the else block. When both choices fail, Python finishes the loop normally and runs else. Try two copies of Ocean in the choices list.

## What to watch for
Parsing the first word depends on our exact classroom response format. Use a structured count and a status in a real service. Bound elapsed time as well as attempts. Never turn a failed lookup into permission to reserve a book automatically.

## Teach it back
Give a learner two tokens representing the maximum number of calls. Collect a token before every lookup. A missing answer still costs a token. Ask what happens when suggestions repeat forever. Limiting the number of suggestions examined prevents endless thinking even when calls are skipped.

## Quick interview check

**If the first result is unknown, does it count as an attempt?**

Yes. It used a call even though the agent did not reach its goal. A budget should include unsuccessful work.

## Practice at home
Add a third permitted choice and compare call counts for success on the first try, success on the last try and complete failure. Sketch each path.

[Read the reference](https://modelcontextprotocol.io/docs/learn/architecture) · [Next lesson — Ground answers in approved notes](/notes/mcp/rag/)
