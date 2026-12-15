---
title: React Fetch and Axios
description: An API result belongs to the request that initiated it and can arrive after the user changes screens. A slow request for batch A overwrites a faster response for batch B.
---
## The idea in one sentence

**An API result belongs to the request that initiated it and can arrive after the user changes screens.**

## A practical example

A slow request for batch A overwrites a faster response for batch B.

**Study focus** — Axios / Fetch: consuming REST APIs from React

Assume a React project with the named components and hooks imported.

```jsx
useEffect(() => {
 const controller = new AbortController()
 fetch("/api/batches/" + id, {signal: controller.signal})
  .then(r => { if (!r.ok) throw Error("Unavailable"); return r.json() })
  .then(setBatch)
  .catch(e => { if (!controller.signal.aborted) setError(e) })
 return () => controller.abort()
}, [id])
```

## How it works

Cleanup aborts the previous fetch. Reset stale errors and loading state on each new ID. Axios can also receive a signal and puts the parsed response body in data.

### A closer look

A request can succeed at the HTTP level while returning a body shaped differently from the client contract. Validate required fields before replacing state. A helpful failure message can identify a missing field during development while users see a clear retry action. Never include credentials or an entire private response in public error reporting.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Fetch and Axios** | Stale results replace fresh data | Cancel old work and guard request identity |
| [Custom React Hooks](/notes/python-full-stack/custom-react-hooks/) | Hooks change order | Move the condition inside an unconditional hook |
| [Loading and Error Boundaries](/notes/python-full-stack/loading-and-error-boundaries/) | An error fallback cannot recover | Reset the failed subtree with valid input |

## Interview question

**How are HTTP errors different?**

Fetch resolves on HTTP error responses. Axios normally rejects statuses outside its configured success range.

## Practice exercise

Delay the first response artificially with a local mock and ensure a room switch never displays old data.

### Check your solution

The final visible batch must match the most recent ID even if the earlier response finishes later. A cancelled request should not display a network failure warning.

## Key takeaways

- Cancel old work and guard request identity.
- An API result belongs to the request that initiated it and can arrive after the user changes screens.

## Module revision

From [Material UI and Ant Design](/notes/python-full-stack/material-ui-and-ant-design/)

**Why wrap a library button?**

A narrow local component can centralise labels, sizes and default behaviour across pages.

**Next:** [Loading and Error Boundaries](/notes/python-full-stack/loading-and-error-boundaries/).
