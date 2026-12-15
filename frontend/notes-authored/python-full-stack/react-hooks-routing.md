---
title: React Hooks, Forms and Routing
description: Create a React job board with controlled search, stable list keys, route parameters and async data. Learn when to use Context or Redux Toolkit.
---
Imagine typing “Delhi” into a jobs filter and seeing the wrong saved job highlighted after sorting. Two decisions usually explain this bug. Which value identifies a row, and where does the saved selection live?

## From JSX to a screen

Create a Vite React project with `npm create vite@latest job-ui -- --template react`, install its dependencies and run the development script. In an existing Create React App repository, first locate the entry point and build scripts. Keep page components under pages, reusable controls under components and request logic under hooks.

JSX describes the desired tree. React compares rendered descriptions, often called the virtual DOM, and commits necessary DOM changes. A function component receives props and returns JSX. A class component reads `this.props`, renders through `render` and schedules updates with `this.setState`. In older code PropTypes may document expected props. Use TypeScript for static contracts and validate JSON at runtime.

## Derive filtered rows during render

```jsx
import { useState } from 'react'

export default function Jobs({ jobs }) {
  const [skill, setSkill] = useState('')
  const [saved, setSaved] = useState([])
  const visible = jobs.filter(job =>
    job.title.toLowerCase().includes(skill.trim().toLowerCase()))
  function toggle(id) {
    setSaved(old => old.includes(id)
      ? old.filter(value => value !== id)
      : [...old, id])
  }
  return <section>
    <label>Skill <input value={skill}
      onChange={e => setSkill(e.target.value)} /></label>
    {visible.length === 0 && <p>No matching roles</p>}
    {visible.map(job => <button key={job.id}
      aria-pressed={saved.includes(job.id)}
      onClick={() => toggle(job.id)}>
      {job.title}
    </button>)}
  </section>
}
```

With IDs 12 and 19, save 19, reverse the input and filter out 12. The saved array still contains 19. A position key can associate local row state with a different job after sorting. The functional updater sees the latest pending state. Mutating the old array would keep its reference and make updates harder to reason about.

## Choose a hook for the job

The input is controlled because state supplies its value. An uncontrolled form can instead read FormData at submission. Use `useRef` for a focus target or mutable value that should not trigger rendering. `useMemo` can reuse an expensive calculation and `useCallback` can stabilise a callback passed to a memoised child. Measure before adding either.

A custom `useJobs(city)` hook can use `useEffect` to synchronise with a remote API. Start a request for the current city, set loading, check Fetch's response status and validate the returned array. Return cleanup that cancels the request via AbortController when the city changes or the component unmounts. Axios also accepts a cancellation signal. Ignore cancellation while displaying genuine failures.

Use a switch for loading, failed and ready states. Within ready, a ternary selects results or an empty message. An error boundary can replace a subtree after a render failure. Catch asynchronous request errors in the request logic itself.

## Routes and shared state

In React Router v6 wrap Routes with BrowserRouter. A Route with path `/jobs/:id` renders the detail view. Read the parameter with `useParams` and call `useNavigate` after a successful application. A protected route should wait for session resolution before redirecting. The API must independently check ownership.

Context works well for a shared theme. For a multi-page application queue, configure a Redux Toolkit store with a slice containing named reducers. Dispatch its generated actions through `useDispatch` and select derived totals through `useSelector`. Keep transient typing state local.

**Portfolio exercise** Build a social feed with the same identity rules for likes and comments. Style spacing with Tailwind utilities or compose Material UI or Ant Design controls. Confirm accessible names and focus order. For Netlify or Vercel, publish the Vite build output with a fallback to the entry HTML for client routes. Reload a nested URL directly and check that a missing API route still returns an API error.

## Lessons in this module

1. [React, JSX and the Virtual DOM](/notes/python-full-stack/react-jsx-and-the-virtual-dom/)
2. [React Project Setup with Vite](/notes/python-full-stack/react-project-setup-with-vite/)
3. [React Functions and Classes](/notes/python-full-stack/react-functions-and-classes/)
4. [React Props and Prop Validation](/notes/python-full-stack/react-props-and-prop-validation/)
5. [React useState and setState](/notes/python-full-stack/react-usestate-and-setstate/)
6. [React Effects, Refs and Memo Hooks](/notes/python-full-stack/react-effects-refs-and-memo-hooks/)
7. [React Event Handlers](/notes/python-full-stack/react-event-handlers/)
8. [React Lists and Stable Keys](/notes/python-full-stack/react-lists-and-stable-keys/)
9. [React Conditional Rendering](/notes/python-full-stack/react-conditional-rendering/)
10. [Controlled and Uncontrolled Forms](/notes/python-full-stack/controlled-and-uncontrolled-forms/)
11. [React Context API](/notes/python-full-stack/react-context-api/)
12. [React Router v6 Navigation](/notes/python-full-stack/react-router-v6-navigation/)
13. [Custom React Hooks](/notes/python-full-stack/custom-react-hooks/)
14. [React Fetch and Axios](/notes/python-full-stack/react-fetch-and-axios/)
15. [Loading and Error Boundaries](/notes/python-full-stack/loading-and-error-boundaries/)
16. [Tailwind CSS in React](/notes/python-full-stack/tailwind-css-in-react/)
17. [Material UI and Ant Design](/notes/python-full-stack/material-ui-and-ant-design/)
18. [Redux Toolkit State Flow](/notes/python-full-stack/redux-toolkit-state-flow/)
19. [Protected Routes in React](/notes/python-full-stack/protected-routes-in-react/)
20. [React Deployment and Deep Links](/notes/python-full-stack/react-deployment-and-deep-links/)

**Next:** [React, JSX and the Virtual DOM](/notes/python-full-stack/react-jsx-and-the-virtual-dom/).
