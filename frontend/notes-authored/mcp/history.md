---
title: From chatbots to MCP
description: Discover why language models need access to changing information and how the Model Context Protocol evolved from its first release in 2024.
---
Your school library bought two copies of Space today. A chatbot says there are five. Which answer would you trust? Start by asking where each number came from.

## From rules to live information
An early rule-based chatbot might recognise the word book and answer with a fixed sentence. A language model learns patterns from many examples. A large language model, or LLM, can turn a question into a fluent explanation. But learning how books work does not tell it what arrived at your school this morning.

A programmer can connect an app to a catalogue using an API, a set of operations offered by another program. Imagine three apps and four catalogues. Writing a different connector for every pair could mean twelve integrations. A shared language lets the apps reuse connectors. Each catalogue still needs someone to explain how its records work.

## Trace the steps
```text
Printed list -> updated record -> fresh lookup
```

## Classroom walkthrough
```text
Before   3 apps x 4 catalogues = 12 possible pairs
Shared   3 clients + 4 servers = 7 implementations
```
These are planning numbers. Each of the twelve pairs still needs testing. A shared interface saves repeated translation work but cannot fix a wrong count in a catalogue.

## What to watch for
On 25 November 2024 Anthropic introduced the Model Context Protocol (MCP). A protocol is an agreement about messages. Later editions changed those rules. Our labs follow the 28 July 2026 edition. Older videos may show a starting handshake called initialize. Keep those examples with their original version.

## Teach it back
Pause and ask who could still give a wrong answer. Even the live service may be wrong if the librarian forgot to record a return. Freshness and correctness are separate questions. Put a time and a source next to every changing fact on the board.

## Quick interview check

**Would retraining every morning solve the problem?**

A book could be borrowed one minute later. Ask for a fresh count and mention when it was checked.

## Practice at home
Draw two apps and three libraries. Count six possible pairs. Now add a fourth library. Circle the one new server and the two connections that need tests.

[Read the reference](https://www.anthropic.com/news/model-context-protocol) · [Next lesson — A library request on paper](/notes/mcp/first-request/)
