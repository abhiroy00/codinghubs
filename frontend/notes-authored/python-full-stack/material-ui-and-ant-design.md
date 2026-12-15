---
title: Material UI and Ant Design
description: A component library supplies reusable controls with conventions for themes, state and interaction. A reporting form needs a submit button that cannot be pressed again while saving.
---
## The idea in one sentence

**A component library supplies reusable controls with conventions for themes, state and interaction.**

## A practical example

A reporting form needs a submit button that cannot be pressed again while saving.

**Study focus** — Component libraries: Material UI / Ant Design basics

Assume a React project with the named components and hooks imported.

```jsx
import Button from "@mui/material/Button"
function Save({ busy }) {
 return <Button variant="contained" type="submit" disabled={busy}>
  {busy ? "Saving…" : "Save report"}
 </Button>
 }
```

## How it works

Material UI forwards the submit behaviour to the underlying button. In Ant Design use htmlType for submission and loading for the progress state. Check the rendered native element.

### A closer look

Component libraries ship choices about typography, spacing and overlay behaviour. When placing a dialog inside a dashboard verify that focus moves into it and returns to its trigger after dismissal. Check Escape and keyboard navigation in the actual composition. Library defaults help but surrounding wrappers can still remove an accessible label or intercept an event.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Material UI and Ant Design** | A button never submits | Check the library prop controlling native button type |
| [Tailwind CSS in React](/notes/python-full-stack/tailwind-css-in-react/) | Dynamic styles vanish in production | Keep complete utility strings visible to the build |
| [Redux Toolkit State Flow](/notes/python-full-stack/redux-toolkit-state-flow/) | State updates cause excessive rerenders | Select the smallest stable value needed |

## Interview question

**Why wrap a library button?**

A narrow local component can centralise labels, sizes and default behaviour across pages.

## Practice exercise

Tab through a form during a simulated save. Add a separate live status so progress remains available to assistive technology.

### Check your solution

The button should submit at most once while the request is pending. The status must remain perceivable after the button becomes disabled and focus moves elsewhere.

## Key takeaways

- Check the library prop controlling native button type.
- A component library supplies reusable controls with conventions for themes, state and interaction.

## Module revision

From [React Deployment and Deep Links](/notes/python-full-stack/react-deployment-and-deep-links/)

**Why exclude assets from fallback?**

Returning HTML for missing JavaScript produces a MIME or parsing failure that masks the missing file.

**Next:** [Redux Toolkit State Flow](/notes/python-full-stack/redux-toolkit-state-flow/).
