---
title: React Router v6 Navigation
description: A router maps browser locations to components and exposes parameters for dynamic pages. A visitor needs to bookmark an individual course and return directly after refreshing.
---
## The idea in one sentence

**A router maps browser locations to components and exposes parameters for dynamic pages.**

## A practical example

A visitor needs to bookmark an individual course and return directly after refreshing.

**Study focus** — React Router v6: BrowserRouter, Routes, Route, useNavigate

Assume a React project with the named components and hooks imported.

```jsx
<BrowserRouter>
 <Routes>
  <Route path="/courses" element={<Catalogue />} />
  <Route path="/courses/:id" element={<Course />} />
  <Route path="*" element={<Missing />} />
 </Routes>
</BrowserRouter>
```

## How it works

At /courses/42 the Course component can read the string 42 through useParams. A Link handles ordinary navigation. Use useNavigate inside a component for a redirect after saving.

### A closer look

Dynamic path segments are strings even when they look numeric. Validate a course identifier before requesting the API and show a useful missing page for unsupported values. Keep filter choices in URL search parameters when users should share or bookmark them. Temporary hover and menu state usually belongs inside the view instead.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Router v6 Navigation** | Deep links fail on reload | Configure client route fallback at the serving host |
| [React Context API](/notes/python-full-stack/react-context-api/) | The wrong language appears | Locate the nearest provider above the consumer |
| [Custom React Hooks](/notes/python-full-stack/custom-react-hooks/) | Hooks change order | Move the condition inside an unconditional hook |

## Interview question

**Why does a refresh sometimes return 404?**

The server must serve the application entry for valid client-side routes.

## Practice exercise

Add an enrolment confirmation route and test browser Back, a direct deep link and an unknown address.

### Check your solution

A direct address should resolve to the same detail as an in-app link. Back should return to the preceding entry and unknown routes should show the missing-page component.

## Key takeaways

- Configure client route fallback at the serving host.
- A router maps browser locations to components and exposes parameters for dynamic pages.

## Module revision

From [Loading and Error Boundaries](/notes/python-full-stack/loading-and-error-boundaries/)

**Will a boundary catch a rejected fetch?**

Handle promise failures in request logic. Boundaries address errors in a descendant render tree.

**Next:** [Custom React Hooks](/notes/python-full-stack/custom-react-hooks/).
