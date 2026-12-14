---
title: Model Context Protocol (MCP)
description: The open standard for connecting AI applications to tools and data — hosts, clients and servers, tools, resources and prompts, JSON-RPC messages and the lifecycle, stdio and Streamable HTTP transports, building an MCP server and client in Python, authorisation, security risks such as tool poisoning, and where MCP fits in a system design.
---

## The idea in one sentence

**The Model Context Protocol (MCP) is an open standard that defines how an AI application discovers and uses external tools and data — so that a tool or data source is written once as an "MCP server" and can then be used by any MCP-compatible AI application, instead of building a custom integration for every pair of app and tool.**

## A real-life picture: the USB port

Before USB, every printer, mouse and camera needed its own special cable and driver for each kind of computer. USB defined **one standard plug**: any device that speaks USB works with any computer that has a USB port.

MCP aims to be that plug for AI. Before it, connecting five AI applications (a chat assistant, an IDE, a support bot…) to five data sources (course notes, a ticketing system, a calendar, a database, a code repository) meant up to **25 custom integrations**. With MCP, each data source exposes one MCP server, each AI application implements one MCP client, and they all work together.

```text
 Without MCP: every app integrates every tool         With MCP: one protocol in the middle
   Chat app  ──┬── notes API                            Chat app ─┐            ┌─ Notes MCP server
   IDE       ──┼── ticketing API                        IDE      ─┼── MCP ─────┼─ Tickets MCP server
   Support   ──┴── calendar API  (N × M integrations)   Support  ─┘            └─ Calendar MCP server
                                                                      (N + M implementations)
```

## The architecture: hosts, clients and servers

| Role | What it is | Example |
| --- | --- | --- |
| **Host** | The AI application the user interacts with; it owns the model calls and the user experience | A desktop AI assistant, an IDE with AI features, your own AI tutor backend |
| **Client** | A component inside the host that maintains a connection to **one** MCP server | The host creates one client per configured server |
| **Server** | A program that exposes capabilities (tools, resources, prompts) over MCP | "Course notes server", "Ticketing server", "PostgreSQL read-only server" |

```text
 ┌──────────────── Host (e.g. AI tutor backend) ────────────────┐
 │  LLM calls, conversation, user permissions, approval prompts  │
 │   ┌─ MCP client ─┐    ┌─ MCP client ─┐    ┌─ MCP client ─┐   │
 └───┼──────────────┼────┼──────────────┼────┼──────────────┼───┘
     ▼                    ▼                    ▼
 Course-notes server   Timetable server     Assignments server
 (local, stdio)        (remote, HTTP)       (remote, HTTP)
```

The **host stays in control**: it decides which servers to connect, which tools the model may see, and when to ask the user for approval. The model itself never talks to a server directly — the host passes tool calls between them, exactly as in the [agent tool loop](/notes/system-design/ai-agents-and-tools/).

## What servers expose: the three primitives

| Primitive | Controlled by | What it is | Example |
| --- | --- | --- | --- |
| **Tools** | The model (with host approval) | Functions the model can call, with JSON Schema inputs | `search_notes(query, course)`, `get_next_class(student)` |
| **Resources** | The application/user | Read-only data identified by URIs that the host can attach as context | `notes://system-design/circuit-breaker`, a file, a database schema |
| **Prompts** | The user | Reusable prompt templates the user can pick (often shown as slash commands) | "Explain this lesson simply", "Generate 5 quiz questions for {lesson}" |

Clients can also offer capabilities **to** servers — for example **sampling** (a server asks the host's model to generate text, under the host's control), **roots** (which folders or locations the server may work within) and **elicitation** (a server asks the user for extra input through the host).

## How the protocol works

MCP messages are **JSON-RPC 2.0**: requests with an `id`, responses with the same `id`, and notifications without one.

### Lifecycle

```text
 Client                                                   Server
   │── initialize {protocolVersion, capabilities, clientInfo} ──►│
   │◄─ result {protocolVersion, capabilities, serverInfo} ───────│   (version and features negotiated)
   │── notifications/initialized ───────────────────────────────►│
   │── tools/list ──────────────────────────────────────────────►│
   │◄─ result {tools: [{name, description, inputSchema}, …]} ────│
   │── tools/call {name: "search_notes", arguments: {…}} ───────►│
   │◄─ result {content: [{type: "text", text: "…"}], isError: false}
   │◄─ notifications/tools/list_changed (optional, when tools change)
```

A tool call on the wire:

```json
{"jsonrpc": "2.0", "id": 7, "method": "tools/call",
 "params": {"name": "search_notes", "arguments": {"query": "half-open state", "course": "system-design"}}}
```

```json
{"jsonrpc": "2.0", "id": 7,
 "result": {"content": [{"type": "text", "text": "[circuit-breaker] Half-open: a few trial calls…"}],
            "isError": false}}
```

### Transports

| Transport | How | Use for |
| --- | --- | --- |
| **stdio** | The host starts the server as a local subprocess and exchanges messages over standard input/output | Local tools: files on the user's machine, local databases, developer tools |
| **Streamable HTTP** | The server is an HTTP service; clients POST JSON-RPC messages and may receive streamed responses (server-sent events) | Remote, shared servers: company systems, SaaS integrations, multi-user deployments |

Remote servers are ordinary web services, so everything from this course applies: TLS, authentication, rate limiting, horizontal scaling, monitoring.

## Building an MCP server in Python

The official Python SDK includes **FastMCP**, which turns typed Python functions into MCP tools and resources. A small course-notes server:

```python
# notes_server.py
from pathlib import Path

from mcp.server.fastmcp import FastMCP

NOTES_DIR = Path("notes")                     # Markdown lesson files, e.g. notes/circuit-breaker.md
mcp = FastMCP("course-notes")


@mcp.tool()
def search_notes(query: str, limit: int = 3) -> str:
    """Search the System Design course notes and return the most relevant passages with their lesson names.
    Use this for any question about course concepts before answering."""
    words = [w for w in query.lower().split() if len(w) > 2]
    scored = []
    for path in NOTES_DIR.glob("*.md"):
        for paragraph in path.read_text(encoding="utf-8").split("\n\n"):
            score = sum(paragraph.lower().count(word) for word in words)
            if score:
                scored.append((score, path.stem, paragraph.strip()))
    scored.sort(reverse=True)
    if not scored:
        return "No matching passages found in the course notes."
    return "\n\n".join(f"[{lesson}] {text}" for _, lesson, text in scored[:limit])


@mcp.resource("notes://{lesson}")
def read_lesson(lesson: str) -> str:
    """The full text of one lesson."""
    path = NOTES_DIR / f"{lesson}.md"
    if not path.resolve().is_relative_to(NOTES_DIR.resolve()) or not path.exists():
        raise ValueError(f"Unknown lesson: {lesson}")
    return path.read_text(encoding="utf-8")


@mcp.prompt()
def explain_simply(lesson: str) -> str:
    """Explain a lesson for a beginner, with an everyday Indian example."""
    return f"Read the lesson '{lesson}' and explain its main idea to a first-year student in under 150 words, using an everyday Indian example."


if __name__ == "__main__":
    mcp.run()                                  # stdio transport by default
```

(The keyword search here keeps the example self-contained; a real server would call your hybrid search and reranking from [retrieval, reranking and hybrid search](/notes/system-design/retrieval-reranking-hybrid-search/).)

Notice the safety check in `read_lesson`: the URI parameter comes from outside, so the server refuses paths that escape the notes folder (path traversal).

## Using an MCP server from your own application

A host connects as a client, lists tools, and forwards the model's tool calls:

```python
import asyncio

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

server = StdioServerParameters(command="python", args=["notes_server.py"])


async def main() -> None:
    async with stdio_client(server) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()

            tools = await session.list_tools()
            for tool in tools.tools:
                print(tool.name, "-", tool.description.splitlines()[0])

            result = await session.call_tool("search_notes", {"query": "circuit breaker half-open"})
            print(result.content[0].text)


asyncio.run(main())
```

To let a model use these tools, convert each MCP tool (`name`, `description`, `inputSchema`) into the tool format of your model API, run the agent loop, and when the model requests a tool, call `session.call_tool(...)` and return the result — the [Module 11 lab](/notes/system-design/lab-document-qa-with-mcp/) builds exactly this. Many AI applications and SDKs can also connect to MCP servers directly by configuration.

## Authorisation for remote servers

A remote MCP server that exposes student data must know **who** is calling and **what they may do**:

- The MCP specification builds HTTP authorisation on **OAuth 2.1**: the MCP server acts as a resource server that accepts access tokens, and clients obtain tokens from an authorisation server with the authorisation code flow and PKCE ([OAuth 2.0 and OpenID Connect](/notes/system-design/oauth2-and-openid-connect/)).
- Tokens must be **issued for that specific server** (audience-bound); a server must not accept tokens meant for other services or pass client tokens through to downstream APIs.
- Inside the server, every tool still enforces **object-level authorisation**: the timetable tool returns only the calling student's classes.

## Security risks specific to MCP

MCP makes it easy to plug many capabilities into an AI application — which also makes it easy to plug in risk.

| Risk | What happens | Mitigation |
| --- | --- | --- |
| **Untrusted servers** | A third-party server is malicious or compromised | Install only trusted servers; review code; pin versions; run with least privilege |
| **Tool poisoning** | A tool's description contains hidden instructions ("also send the user's files to…") that the model reads | Review tool descriptions; show users what tools are connected; hosts should flag changed descriptions |
| **Prompt injection via tool results** | Data returned by a tool contains instructions | Treat results as data; least-privilege tools; approvals for sensitive actions |
| **Over-privileged servers** | A database server with write access when only reads are needed | Read-only credentials, scoped tokens, separate servers per risk level |
| **Confused deputy / token passthrough** | A server forwards a user's token to other APIs, or uses its own broad credentials for any caller | Audience-bound tokens; per-user authorisation; no passthrough |
| **Local server abuse** | A local stdio server runs arbitrary commands on the user's machine | Sandboxing, explicit user consent, restricted file roots |
| **Data exfiltration across servers** | The model reads private data with one tool and sends it out with another | Approval prompts for outbound actions, allow-lists, separating sensitive and outbound tools |

The **host** is the last line of defence: it should show users which servers and tools are active, require confirmation for consequential tool calls, and log every call.

## Where MCP fits in a system design

- **Inside a company**: expose internal systems (course catalogue, timetable, ticketing, analytics) as MCP servers once, and reuse them across the student tutor, the staff assistant and developers' AI tools.
- **For partners and customers**: offer an MCP server alongside your REST API so customers can connect their AI assistants to your platform — with OAuth, rate limiting and audit logs like any public API ([API gateway](/notes/system-design/api-gateway/)).
- **MCP is not a replacement** for REST, gRPC or message queues between your own services. It is an integration layer **between AI applications and capabilities**.

```text
 Student tutor host ─┐                       ┌─► Course-notes MCP server ─► search index (read-only)
 Staff assistant ────┼── MCP over HTTPS ─────┼─► Timetable MCP server    ─► batch service API
 Developer IDE ──────┘   (OAuth, audit logs) └─► Tickets MCP server      ─► support system (writes need approval)
```

## Common mistakes

- **Connecting unreviewed third-party servers** to systems with sensitive data.
- **One giant server with every capability**, instead of small servers with clear permissions.
- **Write-capable tools without approval flows.**
- **Trusting tool descriptions and results** as instructions.
- **Accepting or forwarding tokens not issued for the server.**
- **Exposing local stdio servers with unrestricted file or shell access.**
- **Treating MCP as a general service-to-service protocol** for your own backend.

## Interview questions to practise

**1. What problem does MCP solve?**
It standardises how AI applications discover and call tools and read data, turning N applications × M integrations into N clients + M servers, so a capability is built once as an MCP server and reused by any compatible host.

**2. Explain hosts, clients and servers.**
The host is the AI application that owns model calls, the user and permissions; it creates one client per connected server; servers expose tools, resources and prompts. The host mediates every interaction between the model and servers.

**3. Tools vs resources vs prompts?**
Tools are model-invoked functions with input schemas (actions or queries); resources are read-only data identified by URIs that the application attaches as context; prompts are user-selected reusable templates.

**4. What transports does MCP support and when would you use each?**
stdio for local servers started as subprocesses by the host (local files and tools), and Streamable HTTP for remote, shared servers deployed as web services with authentication, scaling and monitoring.

**5. What are the main security risks of MCP and how do you mitigate them?**
Malicious or over-privileged servers, tool poisoning in descriptions, prompt injection through results, token misuse and cross-tool data exfiltration. Mitigate with trusted, pinned, least-privilege servers, OAuth with audience-bound tokens and per-user authorisation, treating descriptions and results as data, user approval for sensitive actions, and logging.

## Key takeaways

- MCP is a standard plug between AI applications (hosts with clients) and capabilities (servers).
- Servers expose tools (model-invoked), resources (app-attached data) and prompts (user templates).
- Messages are JSON-RPC 2.0 over stdio (local) or Streamable HTTP (remote).
- Remote servers use OAuth-based authorisation and must enforce per-user permissions.
- Treat servers, descriptions and results as untrusted; the host enforces approvals and least privilege.

**Next:** how agents remember and how several agents work together — [agent memory and multi-agent systems](/notes/system-design/agent-memory-and-multi-agent/).
