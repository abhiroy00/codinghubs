---
title: HTML, CSS and JavaScript Forms
description: Follow a job search from DNS to the DOM. Build a responsive HTML form, inspect Fetch requests and handle validation and network failures in JavaScript.
---
A student searches for internships on a phone. The page must work with a keyboard, show the applied filter and distinguish zero vacancies from a failed request. Start with an ordinary URL such as `/jobs/?q=python` so a classmate can open the same results.

## Follow the browser request

DNS resolves the host to an address. The browser establishes a secure connection for HTTPS and sends a GET request containing the path and query. The server responds with a status, headers and a body. The browser parses HTML into the DOM, resolves stylesheet rules, calculates layout and paints pixels. A successful HTML request can coexist with a failed jobs API call. Inspect them separately.

## Build the document before styling it

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Search internships</title>
</head>
<body>
  <main>
    <h1>Find an internship</h1>
    <form action="/jobs/" method="get" id="search">
      <label for="q">Skill</label>
      <input id="q" name="q" required maxlength="60">
      <button>Search</button>
    </form>
    <p id="count" role="status"></p>
  </main>
</body>
</html>
```

The label targets the input ID, while the submitted query uses its name. Use a header and nav for site links, a section with a heading for results, an article per vacancy and a footer for supporting links. Give each job a descriptive link, explain working hours in a paragraph and use empty alt text on purely decorative logos. For a comparison table, label columns with scoped header cells.

## Make cards adapt to space

```css
:root { --gap: 1rem; }
* { box-sizing: border-box; }
.jobs {
  display: grid;
  gap: var(--gap);
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
}
.job { padding: var(--gap); border: 1px solid #ccd6e4; }
.actions { display: flex; flex-direction: column; gap: var(--gap); }
@media (min-width: 40rem) {
  .actions { flex-direction: row; justify-content: space-between; align-items: center; }
}
```

Border-box includes padding and border in the declared width. Margin adds outside space. Grid auto-fit collapses unused tracks, whereas auto-fill can reserve them. Named template areas help when a filter panel must move above the results. Flexbox justifies along its main axis and aligns across it. Changing direction changes those axes.

Within the same cascade layer and importance, an ID selector beats a class selector. Source order resolves equally specific rules. Keep selectors simple. Use a transition for a colour change and a keyframe animation for a multi-stage indicator, respecting reduced motion. With Bootstrap 5, a row of `col-12 col-md-6` columns gives one then two columns. Utilities such as `p-3` adjust spacing around card components.

## Enhance the form with Fetch

Place this module after the form. Assume the endpoint returns a JSON array.

```javascript
const form = document.getElementById('search')
const status = document.querySelector('#count')
let latest = 0
form.addEventListener('submit', async event => {
  event.preventDefault()
  const id = ++latest
  const query = new URLSearchParams(new FormData(form))
  status.textContent = 'Searching…'
  try {
    const response = await fetch('/api/jobs/?' + query)
    if (!response.ok) throw Error('Search failed')
    const jobs = await response.json()
    if (id === latest) status.textContent = jobs.length + ' jobs'
  } catch {
    if (id === latest) status.textContent = 'Search failed. Try again.'
  }
})
```

A submit listener covers button clicks and Enter. Use keydown for shortcuts instead of legacy keypress. Pair mouseover interactions with focus support. The arrow callback awaits a Promise, allowing other events to run. If search two finishes first, the request number suppresses search one's stale answer.

Use block-scoped `const` for stable bindings and `let` for reassignment. Legacy `var` has function scope. Map an array of job objects with `jobs.map(job => job.title)`. A POST creates an application with a request body. Validate the job and applicant again on the server.

**Debugging lab** Use npm to install project dependencies and Vite to serve modules during development. In Chrome DevTools throttle the network, submit twice, inspect query parameters and simulate a 500. Verify the status announces failure. In Elements disable padding to explain the computed card width.

## Lessons in this module

1. [HTTP, DNS and Browser Requests](/notes/python-full-stack/http-dns-and-browser-requests/)
2. [HTML Document Structure](/notes/python-full-stack/html-document-structure/)
3. [HTML Links, Tables and Forms](/notes/python-full-stack/html-links-tables-and-forms/)
4. [Semantic HTML Landmarks](/notes/python-full-stack/semantic-html-landmarks/)
5. [CSS Cascade and Specificity](/notes/python-full-stack/css-cascade-and-specificity/)
6. [CSS Box Model](/notes/python-full-stack/css-box-model/)
7. [Flexbox Alignment](/notes/python-full-stack/flexbox-alignment/)
8. [CSS Grid and Responsive Tracks](/notes/python-full-stack/css-grid-and-responsive-tracks/)
9. [Mobile First Media Queries](/notes/python-full-stack/mobile-first-media-queries/)
10. [CSS Variables and Motion](/notes/python-full-stack/css-variables-and-motion/)
11. [Bootstrap Grid and Utilities](/notes/python-full-stack/bootstrap-grid-and-utilities/)
12. [JavaScript Bindings and Arrows](/notes/python-full-stack/javascript-bindings-and-arrows/)
13. [DOM Selection and Updates](/notes/python-full-stack/dom-selection-and-updates/)
14. [Browser Events and Forms](/notes/python-full-stack/browser-events-and-forms/)
15. [JavaScript Arrays and Objects](/notes/python-full-stack/javascript-arrays-and-objects/)
16. [Promises and Async JavaScript](/notes/python-full-stack/promises-and-async-javascript/)
17. [Fetch GET and POST Requests](/notes/python-full-stack/fetch-get-and-post-requests/)
18. [npm and Vite Basics](/notes/python-full-stack/npm-and-vite-basics/)
19. [Client and Server Validation](/notes/python-full-stack/client-and-server-validation/)
20. [Debugging with Chrome DevTools](/notes/python-full-stack/debugging-with-chrome-devtools/)

**Next:** [HTTP, DNS and Browser Requests](/notes/python-full-stack/http-dns-and-browser-requests/).
