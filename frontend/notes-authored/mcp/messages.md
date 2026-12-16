---
title: Read JSON and match RPC replies
description: Encode and decode a calculator request in Python. Match replies by ID and see how JSON types change the answer to a simple sum.
---
Two children order lunch. The kitchen sends both trays at once. Without order numbers, the waiter has to guess which tray belongs where. A program can face the same problem with replies.

## Read a message from outside in
JSON is a text format for sharing values. Braces hold named fields, brackets hold a list and double quotes surround text. HTTP is a set of rules for exchanging requests and responses over a network. JSON can travel over HTTP or through a local pipe between programs.

RPC means remote procedure call. A caller asks another program to run a named operation. JSON-RPC gives that request a standard shape. Use this small example to practise reading the envelope. It is a generic calculator exercise. A real MCP tool call uses tools/call and additional metadata supplied by the SDK.

## Trace the steps
```text
Dictionary -> JSON text -> dictionary -> reply
```

## Try it in Python
```python
import json

request = {"jsonrpc": "2.0", "id": 7,
           "method": "add", "params": {"a": 2, "b": 3}}
wire = json.dumps(request)
received = json.loads(wire)
args = received["params"]
reply = {"jsonrpc": "2.0", "id": received["id"],
         "result": args["a"] + args["b"]}
print(reply["id"], reply["result"])
```
Expect 7 5. Dumps turns the dictionary into text. Loads reconstructs values. The method names the operation. Params supplies the inputs. The reply copies the ticket number, then places the answer in result.

## What to watch for
JSON-RPC uses an error object for a failed request instead of a successful result. A notification has no request ID and expects no reply. When reading a log, first find a matching ID before judging the answer.

## Teach it back
Hold up two cards labelled 7 and 5. Ask which number tells us what the answer is and which tells us whose answer it is. Repeat with a sum that also equals seven to show why field names matter even when the values match.

## Quick interview check

**What changes if both numbers become quoted text?**

Python joins two strings and gives 23. A schema can require integers before the calculation begins.

## Practice at home
Write two calculator requests numbered 21 and 22. Reverse their responses. Match them by ID, then explain why the protocol version alone cannot identify a request.

[Read the reference](https://www.jsonrpc.org/specification) · [Next lesson — Host, client and server roles](/notes/mcp/architecture/)
