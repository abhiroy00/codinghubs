---
title: React Effects, Refs and Memo Hooks
description: Effects synchronise external resources while refs preserve mutable handles and memo hooks reuse calculated values or functions. A live class page changes rooms without leaving old listeners active.
---
## The idea in one sentence

**Effects synchronise external resources while refs preserve mutable handles and memo hooks reuse calculated values or functions.**

## A practical example

A live class page changes rooms without leaving old listeners active.

**Study focus** — Lifecycle and hooks: useEffect, useRef, useMemo, useCallback

Assume a React project with the named components and hooks imported.

```jsx
function useRoom(room) {
 useEffect(() => {
  const connection = connect(room)
  return () => connection.close()
 }, [room])
}
```

## How it works

Assume connect returns a closable connection. A changed room first cleans up the old effect. Unmounting closes the final connection. A ref can retain a handle without triggering a render.

### A closer look

If search results are derived entirely from props and local state, calculate them during render. An effect that copies those results into another state variable introduces a second update and can briefly display yesterday's list. Profile the calculation before memoising it. A missing dependency in a memo can preserve stale results just as easily as a missing effect dependency.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Effects, Refs and Memo Hooks** | Room changes leak subscriptions | Return cleanup for the exact acquired connection |
| [React useState and setState](/notes/python-full-stack/react-usestate-and-setstate/) | Two increments add only one | Pass updater functions into both setter calls |
| [React Event Handlers](/notes/python-full-stack/react-event-handlers/) | A handler runs on render | Pass a callback instead of calling it immediately |

## Interview question

**What should useMemo and useCallback cache?**

The former can reuse an expensive result and the latter a function identity. Correctness must survive recalculation.

## Practice exercise

Log connect and close across two rooms. Confirm each acquired connection receives cleanup even during development remounts.

### Check your solution

Changing rooms should release the earlier connection. After final unmount there should be no active connection, even if setup and cleanup ran additional times during development.

## Key takeaways

- Return cleanup for the exact acquired connection.
- Effects synchronise external resources while refs preserve mutable handles and memo hooks reuse calculated values or functions.

## Module revision

From [React Conditional Rendering](/notes/python-full-stack/react-conditional-rendering/)

**When is a switch clearer?**

Multiple mutually exclusive states such as loading, failed and ready benefit from explicit cases.

**Next:** [React Event Handlers](/notes/python-full-stack/react-event-handlers/).
