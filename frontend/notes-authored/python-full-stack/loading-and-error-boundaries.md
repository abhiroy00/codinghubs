---
title: Loading and Error Boundaries
description: Request state describes data availability while an error boundary supplies a fallback for rendering failures. A dashboard displays no results for several seconds before its report appears.
---
## The idea in one sentence

**Request state describes data availability while an error boundary supplies a fallback for rendering failures.**

## A practical example

A dashboard displays no results for several seconds before its report appears.

**Study focus** — Loading states, error boundaries

Assume a React project with the named components and hooks imported.

```jsx
function Report({ state }) {
 if (state.pending) return <p role="status">Loading report</p>
 if (state.error) return <p role="alert">Report unavailable</p>
 return state.rows.length ? <Chart rows={state.rows} /> : <p>No rows</p>
 }
```

## How it works

Empty appears only after a successful response. A separate boundary around Chart can preserve the rest of the dashboard if the chart throws while rendering.

### A closer look

Choose a boundary around a region that can fail independently. A broken chart should leave its raw data table and page navigation available. Give recovery a way to change state or remount the failed region. A retry that immediately renders the same invalid props will recreate the same error without helping the reader.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Loading and Error Boundaries** | An error fallback cannot recover | Reset the failed subtree with valid input |
| [React Fetch and Axios](/notes/python-full-stack/react-fetch-and-axios/) | Stale results replace fresh data | Cancel old work and guard request identity |
| [Tailwind CSS in React](/notes/python-full-stack/tailwind-css-in-react/) | Dynamic styles vanish in production | Keep complete utility strings visible to the build |

## Interview question

**Will a boundary catch a rejected fetch?**

Handle promise failures in request logic. Boundaries address errors in a descendant render tree.

## Practice exercise

Mock slow success, empty success, failed request and a broken chart. Define a retry action for each recoverable failure.

### Check your solution

The chart error should leave navigation usable. A failed request should have a retry action, while a successful empty response should explain that no data exists.

## Key takeaways

- Reset the failed subtree with valid input.
- Request state describes data availability while an error boundary supplies a fallback for rendering failures.

## Module revision

From [Redux Toolkit State Flow](/notes/python-full-stack/redux-toolkit-state-flow/)

**Why does push work here?**

Toolkit supplies an Immer draft inside slice reducers and produces an immutable next value.

**Next:** [Tailwind CSS in React](/notes/python-full-stack/tailwind-css-in-react/).
