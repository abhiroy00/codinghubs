---
title: Tailwind CSS in React
description: Utility classes compose a visual rule from small single-purpose declarations in JSX. An attendance badge needs readable status text and two consistent colour schemes.
---
## The idea in one sentence

**Utility classes compose a visual rule from small single-purpose declarations in JSX.**

## A practical example

An attendance badge needs readable status text and two consistent colour schemes.

**Study focus** — Tailwind CSS with React

Assume a React project with the named components and hooks imported.

```jsx
function Badge({ present }) {
 const tone = present ? "bg-green-100 text-green-900" : "bg-gray-100 text-gray-900"
 return <span className={"rounded px-2 py-1 " + tone}>
  {present ? "Present" : "Absent"}
 </span>
 }
```

## How it works

With Tailwind configured, the full class names are discoverable during source scanning. Both branches retain shared spacing. The label carries meaning even without colour.

### A closer look

Responsive utility variants usually describe what changes from a breakpoint upward. Start with a label that fits the smallest screen, then add wider arrangements with complete variant classes. Check the compiled stylesheet after refactoring a component into another directory because build-time scanning must include the file containing its utility names.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Tailwind CSS in React** | Dynamic styles vanish in production | Keep complete utility strings visible to the build |
| [Loading and Error Boundaries](/notes/python-full-stack/loading-and-error-boundaries/) | An error fallback cannot recover | Reset the failed subtree with valid input |
| [Material UI and Ant Design](/notes/python-full-stack/material-ui-and-ant-design/) | A button never submits | Check the library prop controlling native button type |

## Interview question

**Why avoid constructing half a class name?**

Build-time scanning may never encounter the completed utility string.

## Practice exercise

Add a pending state with a third complete class pair. Check all variants in a production build.

### Check your solution

The pending label must remain identifiable with colour disabled. Each variant should retain the same padding and a visible text label in the built application.

## Key takeaways

- Keep complete utility strings visible to the build.
- Utility classes compose a visual rule from small single-purpose declarations in JSX.

## Module revision

From [Protected Routes in React](/notes/python-full-stack/protected-routes-in-react/)

**Does hiding the route secure records?**

The API must check identity, role and object ownership for every protected operation.

**Next:** [Material UI and Ant Design](/notes/python-full-stack/material-ui-and-ant-design/).
