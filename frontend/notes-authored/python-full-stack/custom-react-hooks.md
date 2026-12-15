---
title: Custom React Hooks
description: A custom hook packages repeatable stateful behaviour behind a function whose name begins with use. A course card and sidebar each need their own expand control.
---
## The idea in one sentence

**A custom hook packages repeatable stateful behaviour behind a function whose name begins with use.**

## A practical example

A course card and sidebar each need their own expand control.

**Study focus** — Custom hooks: building reusable logic

Assume a React project with the named components and hooks imported.

```jsx
function useToggle(initial = false) {
 const [open, setOpen] = useState(initial)
 return [open, () => setOpen(value => !value)]
}
```

## How it works

Each top-level call stores its own state in the calling component. The returned callback uses the latest queued value. Calling it twice restores the original state.

### A closer look

Use a consistent call order on every render. A custom hook containing an effect should still be called unconditionally. Put an enabled test within the effect to skip work when necessary. That structure keeps hook state associated with the same positions when a component switches between enabled and disabled modes.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Custom React Hooks** | Hooks change order | Move the condition inside an unconditional hook |
| [React Router v6 Navigation](/notes/python-full-stack/react-router-v6-navigation/) | Deep links fail on reload | Configure client route fallback at the serving host |
| [React Fetch and Axios](/notes/python-full-stack/react-fetch-and-axios/) | Stale results replace fresh data | Cancel old work and guard request identity |

## Interview question

**Do hook calls share data?**

They share the implementation. To synchronise two controls lift one state owner above both.

## Practice exercise

Connect two buttons to independent hooks, then make them control one panel through a shared parent.

### Check your solution

Independent toggles can show different values. Once the parent owns one shared value both controls must report the same panel state after either one is activated.

## Key takeaways

- Move the condition inside an unconditional hook.
- A custom hook packages repeatable stateful behaviour behind a function whose name begins with use.

## Module revision

From [Tailwind CSS in React](/notes/python-full-stack/tailwind-css-in-react/)

**Why avoid constructing half a class name?**

Build-time scanning may never encounter the completed utility string.

**Next:** [React Fetch and Axios](/notes/python-full-stack/react-fetch-and-axios/).
