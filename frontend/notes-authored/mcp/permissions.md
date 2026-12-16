---
title: Protect student records
description: Practise authorization with fictional attendance records. Check ownership and scopes, then explain why user confirmation alone is insufficient.
---
A child can read the library rules. Should the same child see another learner's attendance? Both questions are simple reads. The difference is who is asking and which record belongs to them.

## Check the person and the record
Authentication establishes identity. Authorization decides what that identity may do. A scope describes an allowed kind of operation. Even with a read scope the server must decide whether the particular record belongs to this learner or an assigned class.

Run this fictional policy in privacy.py. The first argument stands for an identity already checked by the server. In real use it must come from a trusted authentication layer. A name typed into chat cannot serve as proof of identity.

## Trace the steps
```text
Verified identity -> scope -> ownership -> read
```

## Try it in Python
```python
attendance = {"demo1": 8, "demo2": 6}

def read_count(identity, scopes, owner):
    if "attendance:read" not in scopes or identity != owner:
        return "Access denied"
    return attendance.get(owner, "No record")

scope = {"attendance:read"}
print(read_count("demo1", scope, "demo1"))
print(read_count("demo1", scope, "demo2"))
print(read_count("demo1", set(), "demo1"))
```
The first answer is 8. Both remaining answers are Access denied. The second request targets someone else's record. The third lacks permission. Draw a table with one column for scope and one for ownership. Both must pass before reading.

## What to watch for
A protected HTTP deployment can use OAuth to delegate limited access. The resource server validates the token for its own audience and checks expiry and scope. Keep tokens out of logs and prompts. This Python exercise only demonstrates the policy decision. It does not implement authentication.

## Teach it back
Make four paper cards covering all combinations of scope present or absent and owner matching or different. Turn over only the card that should allow a read. Ask what happens if the account is signed out. The identity must be established before this table applies.

## Quick interview check

**Can a confirmation button replace a server permission check?**

No. Confirmation records intent. Server authorization protects records even when a different client sends the request.

## Practice at home
Extend the paper policy for a teacher assigned only to class A. Write examples for their own class, another class and an expired assignment. Decide which data can appear in an audit log without exposing attendance counts.

[Read the reference](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) · [Next lesson — Test MCP with Inspector and Python](/notes/mcp/testing/)
