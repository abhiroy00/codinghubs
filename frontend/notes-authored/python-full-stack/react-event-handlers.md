---
title: React Event Handlers
description: React handlers are functions passed to elements and invoked when the corresponding interaction occurs. A remove button sits inside a clickable course card.
---
## The idea in one sentence

**React handlers are functions passed to elements and invoked when the corresponding interaction occurs.**

## A practical example

A remove button sits inside a clickable course card.

**Study focus** — Event handling in React

Assume a React project with the named components and hooks imported.

```jsx
function Remove({ id, onRemove }) {
 return <button type="button" onClick={event => {
  event.stopPropagation()
  onRemove(id)
 }}>Remove</button>
 }
```

## How it works

The closure captures the current ID. Clicking calls the parent callback once and suppresses ancestor click handlers. The explicit button type avoids accidental submission.

### A closer look

A callback passed as onRemove communicates intent without exposing how the parent actually updates data. The parent can confirm a deletion, call an API and decide whether to show an error. Keeping these responsibilities out of the small button makes it easier to test that keyboard activation sends exactly one expected identifier.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Event Handlers** | A handler runs on render | Pass a callback instead of calling it immediately |
| [React Effects, Refs and Memo Hooks](/notes/python-full-stack/react-effects-refs-and-memo-hooks/) | Room changes leak subscriptions | Return cleanup for the exact acquired connection |
| [React Lists and Stable Keys](/notes/python-full-stack/react-lists-and-stable-keys/) | Edits move after sorting | Key each row by a persistent record identifier |

## Interview question

**Why avoid onClick set to onRemove(id)?**

That expression calls the function during rendering and assigns its return value as the handler.

## Practice exercise

Add a cancellation action and test button activation with Enter and Space inside a form.

### Check your solution

The remove handler should receive the intended identifier exactly once per activation. Neither the surrounding card handler nor form submission should run as a side effect.

## Key takeaways

- Pass a callback instead of calling it immediately.
- React handlers are functions passed to elements and invoked when the corresponding interaction occurs.

## Module revision

From [Controlled and Uncontrolled Forms](/notes/python-full-stack/controlled-and-uncontrolled-forms/)

**Why initialise with an empty string?**

Starting undefined and later supplying a string switches ownership during the field lifetime.

**Next:** [React Lists and Stable Keys](/notes/python-full-stack/react-lists-and-stable-keys/).
