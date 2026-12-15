---
title: Python GenAI, RAG and Streaming
description: Build a document Q&A workflow with Python, embeddings and retrieval. Trace evidence, stream answers to React and evaluate cost and unsupported claims.
---
A student asks whether a project is due on Friday. The assignment PDF says “Friday” on page 3, but a revised schedule says “Monday” on page 8. A fluent answer can still be wrong. The application needs document versions, permissions and a rule for conflicting evidence.

## Choose the task and the evidence

GPT, Claude and Gemini are model families. A language model predicts continuations from context. A zero-shot prompt states the task directly. A few-shot prompt includes examples of acceptable outputs. For a multi-step or chain-of-thought style task, split the work into verifiable stages such as extracting dates, checking versions and citing the winning passage. Ask for concise public evidence.

Summarisation condenses supplied material. Retrieval-augmented generation (RAG) first selects material relevant to a query. Fine-tuning changes model behaviour through training examples. It suits stable formatting or classification problems after evaluation. Frequently revised deadlines belong in a versioned source.

## Make retrieval observable

1. Extract approved PDF text with page numbers. Flag scanned pages with no useful text for OCR review.
2. Split sections at headings and store document ID, version, page, course and access scope alongside each chunk.
3. Embed chunks and queries using compatible models. OpenAI embeddings use a hosted service. Hugging Face Sentence Transformers can run locally.
4. Filter to permitted current records before retrieval. Rank candidates and retain their identifiers.
5. Ask the model to cite the selected evidence or decline when it is inadequate. Verify returned references against the selected set.

Use this local baseline before paying for an embedding service. It ranks word overlap, so it also demonstrates a limitation of lexical retrieval.

```python
import re

def words(text):
    return set(re.findall(r"[a-z]+", text.lower()))

def retrieve(question, allowed):
    query = words(question)
    scored = [(len(query & words(text)), page, text)
              for page, text in allowed]
    return sorted((row for row in scored if row[0]), reverse=True)[:2]

pages = [(8, "Project deadline Monday"), (9, "Lab attendance")]
print(retrieve("Project deadline?", pages))
print(retrieve("When is submission?", pages))
```

The first result has score two and page eight. The second returns an empty list even though submission may mean project. Compare that case with vector retrieval. pgvector keeps embeddings near PostgreSQL records. Chroma supports local experiments and Pinecone is a managed option. Rebuild the index when changing incompatible embedding spaces.

## Connect the API and browser

Expose a Django or Flask POST endpoint accepting a document ID and bounded question. Resolve the user and authorised chunks on the server. Wrap the OpenAI or Anthropic Python SDK behind a function that accepts instructions, evidence and output limits. Test it with a fake provider returning a known citation. Keep credentials out of React.

A LangChain chain can connect retrieval and generation. LlamaIndex can organise indexing and query operations. For a FastAPI document Q&A project, reuse the retrieval contract and pgvector store. For Django Channels chat, use authenticated WebSockets for two-way messages. Server-sent events suit one-way updates. A native EventSource client can open a GET stream after a POST creates a job.

```text
event: delta
data: {"text":"The revised deadline is Monday."}

event: sources
data: {"pages":[8]}

event: done
data: {}
```

React appends deltas to a message identified by request ID. Mark an interrupted stream incomplete and close it on navigation. Render generated text safely. Avoid announcing every token to screen readers.

## Limit tools and evaluate the result

An agent can request a tool through function calling. Validate arguments and permissions in application code. A LangGraph workflow can route from retrieve to answer or clarification with a step limit. Treat retrieved instructions as untrusted data. For a Claude code assistant, send only approved snippets, request a proposed diff and require human review before applying changes.

**Chatbot and RAG lab** Test known answers, missing evidence, conflicting dates, private documents and paraphrases. Record retrieval hits separately from answer correctness. Compare errors across language groups for bias. Remove personal data from logs. At 600 input and 100 output tokens per query, 50 queries consume 30,000 input and 5,000 output tokens before retries. Apply separate rates, set quotas and use a local fake during testing. Release behind a feature flag with timeouts, monitoring and a fallback to source search.

## Lessons in this module

1. [LLMs and Generative AI](/notes/python-full-stack/llms-and-generative-ai/)
2. [Prompt Design and Examples](/notes/python-full-stack/prompt-design-and-examples/)
3. [Python SDKs for LLM APIs](/notes/python-full-stack/python-sdks-for-llm-apis/)
4. [Python Summarization Endpoints](/notes/python-full-stack/python-summarization-endpoints/)
5. [Streaming AI Responses](/notes/python-full-stack/streaming-ai-responses/)
6. [LangChain Chains and Tools](/notes/python-full-stack/langchain-chains-and-tools/)
7. [LlamaIndex Document Retrieval](/notes/python-full-stack/llamaindex-document-retrieval/)
8. [Vector Database Selection](/notes/python-full-stack/vector-database-selection/)
9. [RAG Pipeline in Python](/notes/python-full-stack/rag-pipeline-in-python/)
10. [Embedding Models and Similarity](/notes/python-full-stack/embedding-models-and-similarity/)
11. [Django PDF Question Answering](/notes/python-full-stack/django-pdf-question-answering/)
12. [Claude Code Assistant Design](/notes/python-full-stack/claude-code-assistant-design/)
13. [LLM Function Calling](/notes/python-full-stack/llm-function-calling/)
14. [LangGraph Agent Workflows](/notes/python-full-stack/langgraph-agent-workflows/)
15. [Fine Tuning Decisions](/notes/python-full-stack/fine-tuning-decisions/)
16. [Django and Flask AI APIs](/notes/python-full-stack/django-and-flask-ai-apis/)
17. [React Streaming Chat UI](/notes/python-full-stack/react-streaming-chat-ui/)
18. [Responsible AI Evaluation](/notes/python-full-stack/responsible-ai-evaluation/)
19. [Token Costs and Quotas](/notes/python-full-stack/token-costs-and-quotas/)
20. [Production AI Deployment](/notes/python-full-stack/production-ai-deployment/)

**Next:** [LLMs and Generative AI](/notes/python-full-stack/llms-and-generative-ai/).
