---
title: Controlled and Uncontrolled Forms
description: A controlled field takes its current value from React state while an uncontrolled field retains its value in the DOM. A username preview needs every keystroke but an optional comment matters only at submission.
---
## The idea in one sentence

**A controlled field takes its current value from React state while an uncontrolled field retains its value in the DOM.**

## A practical example

A username preview needs every keystroke but an optional comment matters only at submission.

**Study focus** — Forms in React: controlled vs uncontrolled inputs

Assume a React project with the named components and hooks imported.

```jsx
function Profile() {
 const [name, setName] = useState("")
 return <form>
  <label>Name<input value={name} onChange={e => setName(e.target.value)} /></label>
  <output>{name}</output>
  <label>Comment<textarea name="comment" defaultValue="" /></label>
 </form>
 }
```

## How it works

Typing updates the preview. Read the comment using FormData on submit. A controlled field needs a synchronous update path or typed characters may disappear.

### A closer look

A file picker is typically read through its files collection or FormData. Browsers limit attempts to set a local file path from JavaScript. A checkbox uses checked and the event's checked value for a boolean. Reusing one text-input handler for every control can therefore store a filename-like string or the value on instead of the intended data.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Controlled and Uncontrolled Forms** | A text field cannot change | Update its controlled value during onChange |
| [React Conditional Rendering](/notes/python-full-stack/react-conditional-rendering/) | An empty list displays zero | Use a boolean condition before logical AND |
| [React Context API](/notes/python-full-stack/react-context-api/) | The wrong language appears | Locate the nearest provider above the consumer |

## Interview question

**Why initialise with an empty string?**

Starting undefined and later supplying a string switches ownership during the field lifetime.

## Practice exercise

Implement reset for both fields and verify a native form reset alone does not clear the controlled preview.

### Check your solution

An explicit setName call clears the controlled preview. Resetting the form restores the uncontrolled comment to its default. Both fields should match their initial state afterwards.

## Key takeaways

- Update its controlled value during onChange.
- A controlled field takes its current value from React state while an uncontrolled field retains its value in the DOM.

## Module revision

From [Custom React Hooks](/notes/python-full-stack/custom-react-hooks/)

**Do hook calls share data?**

They share the implementation. To synchronise two controls lift one state owner above both.

**Next:** [React Context API](/notes/python-full-stack/react-context-api/).
