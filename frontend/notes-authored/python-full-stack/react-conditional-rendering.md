---
title: React Conditional Rendering
description: A component can select different JSX branches according to the current application state. An empty inbox accidentally renders a stray zero next to its heading.
---
## The idea in one sentence

**A component can select different JSX branches according to the current application state.**

## A practical example

An empty inbox accidentally renders a stray zero next to its heading.

**Study focus** — Conditional rendering: ternary, &&, switch

Assume a React project with the named components and hooks imported.

```jsx
function Inbox({ count }) {
 return <section>
  {count > 0 && <strong>{count} unread</strong>}
  {count === 0 ? "All caught up" : "Review messages"}
 </section>
 }
```

## How it works

The comparison produces a boolean. A raw zero on the left of logical AND would return zero, which React can display. The ternary chooses exactly one label.

### A closer look

A local loading flag and an independent error flag can produce combinations that have no useful display. A status with explicit pending, ready and failed alternatives prevents accidental overlap. Keep the last successful data if the design supports refreshing in place and describe that state separately from the very first load.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Conditional Rendering** | An empty list displays zero | Use a boolean condition before logical AND |
| [React Lists and Stable Keys](/notes/python-full-stack/react-lists-and-stable-keys/) | Edits move after sorting | Key each row by a persistent record identifier |
| [Controlled and Uncontrolled Forms](/notes/python-full-stack/controlled-and-uncontrolled-forms/) | A text field cannot change | Update its controlled value during onChange |

## Interview question

**When is a switch clearer?**

Multiple mutually exclusive states such as loading, failed and ready benefit from explicit cases.

## Practice exercise

Give loading priority over empty state and test zero, one and an unavailable count.

### Check your solution

A pending request with an empty initial array should show loading. A completed empty response shows the empty message, while failure offers a separate recovery path.

## Key takeaways

- Use a boolean condition before logical AND.
- A component can select different JSX branches according to the current application state.

## Module revision

From [React Router v6 Navigation](/notes/python-full-stack/react-router-v6-navigation/)

**Why does a refresh sometimes return 404?**

The server must serve the application entry for valid client-side routes.

**Next:** [Controlled and Uncontrolled Forms](/notes/python-full-stack/controlled-and-uncontrolled-forms/).
