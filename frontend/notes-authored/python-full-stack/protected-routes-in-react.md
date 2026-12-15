---
title: Protected Routes in React
description: A protected route decides which screen to show after session resolution while the backend authorises the data request. A signed-in learner briefly sees a login screen on every refresh.
---
## The idea in one sentence

**A protected route decides which screen to show after session resolution while the backend authorises the data request.**

## A practical example

A signed-in learner briefly sees a login screen on every refresh.

**Study focus** — Protected routes and authentication flow

Assume a React project with the named components and hooks imported.

```jsx
function Private({ session }) {
 if (session.pending) return <p>Checking session</p>
 return session.user ? <Outlet /> : <Navigate to="/login" replace />
 }
```

## How it works

The pending branch prevents premature redirection. Once resolved, nested routes appear through Outlet. Replace avoids adding a useless restricted entry to browser history.

### A closer look

After login, return the learner only to a validated local destination. An arbitrary redirect URL supplied through a query parameter can send a user outside the intended app. Keep route protection aware of session loading, expiry and explicit logout. Test switching between two accounts while a private detail request remains in progress.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Protected Routes in React** | Login flashes during refresh | Separate unresolved identity from anonymous identity |
| [Redux Toolkit State Flow](/notes/python-full-stack/redux-toolkit-state-flow/) | State updates cause excessive rerenders | Select the smallest stable value needed |
| [React Deployment and Deep Links](/notes/python-full-stack/react-deployment-and-deep-links/) | A lazy route fails after release | Retain earlier hashed assets during the transition |

## Interview question

**Does hiding the route secure records?**

The API must check identity, role and object ownership for every protected operation.

## Practice exercise

Model pending, signed out and expired sessions with mock responses. Clear private cached data when the user changes.

### Check your solution

Pending state must show neither private content nor an incorrect login redirect. Expired identity clears restricted data and returns the learner through the approved sign-in flow.

## Key takeaways

- Separate unresolved identity from anonymous identity.
- A protected route decides which screen to show after session resolution while the backend authorises the data request.

## Module revision

From [React Project Setup with Vite](/notes/python-full-stack/react-project-setup-with-vite/)

**Why can migration break asset paths?**

Tooling may resolve public paths and environment variables differently. Check references before removing old scripts.

**Next:** [React Deployment and Deep Links](/notes/python-full-stack/react-deployment-and-deep-links/).
