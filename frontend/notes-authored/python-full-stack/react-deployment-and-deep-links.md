---
title: React Deployment and Deep Links
description: A production SPA needs static assets and a routing rule for valid client-side addresses. A Netlify or Vercel preview opens the home page but refreshing a saved job fails.
---
## The idea in one sentence

**A production SPA needs static assets and a routing rule for valid client-side addresses.**

## A practical example

A Netlify or Vercel preview opens the home page but refreshing a saved job fails.

**Study focus** — Deploying React apps to Netlify / Vercel

Assume a React project with the named components and hooks imported.

```bash
npm ci
npm run build
npm run preview
```

## How it works

With a Vite project and committed lockfile these commands build and preview dist locally. Deploy the output directory and configure the host's SPA fallback separately. A local preview cannot prove the hosted rewrite works.

### A closer look

When releasing new HTML and fingerprinted JavaScript, publish the referenced assets before the new entry page. Keep the previous assets available long enough for an already open tab to finish loading lazy routes. Otherwise a navigational click can fail after deployment even though a complete reload appears to fix the problem.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Deployment and Deep Links** | A lazy route fails after release | Retain earlier hashed assets during the transition |
| [Protected Routes in React](/notes/python-full-stack/protected-routes-in-react/) | Login flashes during refresh | Separate unresolved identity from anonymous identity |
| [Redux Toolkit State Flow](/notes/python-full-stack/redux-toolkit-state-flow/) | State updates cause excessive rerenders | Select the smallest stable value needed |

## Interview question

**Why exclude assets from fallback?**

Returning HTML for missing JavaScript produces a MIME or parsing failure that masks the missing file.

## Practice exercise

Create a routing matrix for a nested link, a missing script and an API URL. Only the client route should return the app shell.

### Check your solution

A client route should receive the HTML entry. A missing script should receive a genuine missing-resource response. An API path should retain its API status and representation.

## Key takeaways

- Retain earlier hashed assets during the transition.
- A production SPA needs static assets and a routing rule for valid client-side addresses.

## Module revision

From [React Functions and Classes](/notes/python-full-stack/react-functions-and-classes/)

**Can a class call a hook?**

Hooks belong in function components or custom hooks. A function wrapper can pass the result into older classes.

**Next:** [PostgreSQL and MongoDB Queries](/notes/python-full-stack/postgresql-mongodb/).
