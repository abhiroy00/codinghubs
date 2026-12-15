---
title: Redux Toolkit State Flow
description: Redux Toolkit groups state changes into slices and connects dispatched actions to subscribed selectors. A saved course total appears in a header and a separate catalogue.
---
## The idea in one sentence

**Redux Toolkit groups state changes into slices and connects dispatched actions to subscribed selectors.**

## A practical example

A saved course total appears in a header and a separate catalogue.

**Study focus** — Redux Toolkit: store, slices, actions, useSelector, useDispatch

Assume a React project with the named components and hooks imported.

```jsx
const saved = createSlice({
 name: "saved", initialState: [],
 reducers: { add(state, action) {
  if (!state.includes(action.payload)) state.push(action.payload)
 } }
})
const store = configureStore({ reducer: { saved: saved.reducer } })
```

## How it works

With Toolkit imports and a React Redux Provider, useDispatch sends saved.actions.add(7). A component reading useSelector(s => s.saved.length) sees one even after two identical additions.

### A closer look

A selector constructing a new object on every call can trigger updates even if its underlying values have not changed. Select the smallest primitive needed or use a memoised selector for expensive derived lists. Avoid putting DOM nodes, promises and functions into persistent Redux state because replay and serialisation become unreliable.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Redux Toolkit State Flow** | State updates cause excessive rerenders | Select the smallest stable value needed |
| [Material UI and Ant Design](/notes/python-full-stack/material-ui-and-ant-design/) | A button never submits | Check the library prop controlling native button type |
| [Protected Routes in React](/notes/python-full-stack/protected-routes-in-react/) | Login flashes during refresh | Separate unresolved identity from anonymous identity |

## Interview question

**Why does push work here?**

Toolkit supplies an Immer draft inside slice reducers and produces an immutable next value.

## Practice exercise

Implement removal and assert that deleting an absent ID leaves the displayed count unchanged.

### Check your solution

Adding the same ID twice creates one saved entry. Removing another ID leaves the count unchanged. Removing the saved ID restores the original zero count.

## Key takeaways

- Select the smallest stable value needed.
- Redux Toolkit groups state changes into slices and connects dispatched actions to subscribed selectors.

## Module revision

From [React, JSX and the Virtual DOM](/notes/python-full-stack/react-jsx-and-the-virtual-dom/)

**Does rendering always rewrite the DOM?**

A component can run again while producing identical output that requires no visible change.

**Next:** [Protected Routes in React](/notes/python-full-stack/protected-routes-in-react/).
