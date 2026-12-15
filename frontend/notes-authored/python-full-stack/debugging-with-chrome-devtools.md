---
title: Debugging with Chrome DevTools
description: Debug an empty jobs list in Chrome DevTools. Inspect a JSON response, trace a render function, distinguish hidden nodes from missing ones and verify the fix.
---
## The idea in one sentence

**DevTools connects visible symptoms to network responses, JavaScript execution and computed styles.**

## A practical example

An API returns two jobs but the list appears empty.

**Study focus** — Debugging with Chrome DevTools

Use a practice page and the browser developer tools.

```javascript
const payload = {results: ["QA", "Dev"]}
console.log(Array.isArray(payload))
console.table(payload.results)
```

## How it works

The first check is false because the response is an object. The table shows two entries under results. Inspect Network before assuming a CSS problem.

### A closer look

Use a clean sequence when reproducing a bug. Record viewport, route, filter and response shape. Toggle one declaration temporarily or pause one handler, then reload to confirm the behaviour without the temporary change. A DevTools edit usually changes only the current document. Apply the actual correction in source and repeat the original steps before closing the issue.

## Begin with a reproducible symptom

A student opens the placement board and sees the page heading followed by a blank area. A teammate says the jobs service returned two roles. Another teammate suspects a stylesheet change. Both explanations sound possible because the screen only shows the final result of several independent operations.

Write a short reproduction before editing anything. Open the jobs page, wait until the loading message changes, and count the visible role titles. The expected result is two titles in the order QA and Dev. The observed result is an empty list. Record whether the heading appears and whether the loading message ever changes. Those observations tell you which parts of the page executed.

This lab uses a local JSON file so that you can inspect a real browser request without relying on an external service. There are two separate defects. Fixing the first produces an important change in the document even though the page still appears incomplete.

## Prepare the local case

Create an empty practice folder with two files. The first is `jobs.json`. It contains an object with a list and a separate count. This shape lets an API supply metadata alongside the visible records.

```json
{
  "count": 2,
  "results": ["QA", "Dev"]
}
```

Save the following document as `index.html` in the same folder. Leave both deliberate defects in place for the first run.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Placement board debugging lab</title>
  <style>
    body { font: 1rem/1.5 system-ui; margin: 2rem; }
    #jobs { display: none; }
    #jobs li { margin-block: 0.5rem; }
  </style>
</head>
<body>
  <main>
    <h1>Open roles</h1>
    <p id="status" role="status">Loading roles…</p>
    <ul id="jobs"></ul>
  </main>
  <script>
    const list = document.querySelector("#jobs");
    const statusLine = document.querySelector("#status");

    function render(rows) {
      list.replaceChildren();
      for (const title of rows) {
        const item = document.createElement("li");
        item.textContent = title;
        list.append(item);
      }
      statusLine.textContent = "Roles shown: " + rows.length;
    }

    async function loadJobs() {
      const response = await fetch("./jobs.json");
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      render(data);
    }

    loadJobs().catch(error => {
      console.error(error);
      statusLine.textContent = "Could not display roles.";
    });
  </script>
</body>
</html>
```

Open a terminal inside the practice folder. With Python installed, start a local file server for this directory.

```bash
python -m http.server 8080 --bind 127.0.0.1
```

Visit `http://127.0.0.1:8080/` in Chrome. Keep the terminal available while you test. Stop the server with Ctrl+C when you finish. Serving the folder over HTTP gives the JSON request an ordinary local URL. Opening the file directly from the filesystem creates different conditions for Fetch.

## Check the request before inspecting the loop

Open DevTools, select Network and reload the page. Filter for `jobs.json`. Select the request and inspect its URL, status and response body. If the browser reuses a cached copy during edits, temporarily disable caching while DevTools is open and reload again.

The expected body begins with an opening brace. Inside the object, the results property begins with a square bracket. This small difference determines which value can be traversed by the loop. The count field provides a useful clue about the intended number of rows, but it does not supply the rows themselves.

| Observation | Next question |
| --- | --- |
| No jobs request | Did the script reach loadJobs? |
| Status 404 | Is the JSON file in the directory being served? |
| Successful response containing HTML | Did the request reach the intended file? |
| Successful JSON object | Which property holds the list? |
| Correct array passed to render | Did the function create list items? |
| Items exist but remain invisible | Which layout or visibility rule applies? |

A successful status confirms that the server supplied a response in the successful range. It says little about whether the returned data matches the renderer's assumptions. An HTML page served with a successful status can still cause JSON parsing to fail. Inspect a small part of the actual body before deciding which layer deserves attention.

## Pause where the data crosses a boundary

In Sources, open the page script and place a line breakpoint on `render(data)`. Reload the page. At this point the response has been parsed and the renderer has yet to run. Evaluate the following expressions in the console while execution is paused in the correct frame.

```javascript
Object.keys(data)
Array.isArray(data)
Array.isArray(data.results)
data.results.length
```

The keys should include count and results. The two array checks give false and true respectively. The length is two. Resume execution and examine the error recorded by the catch handler. The message should indicate that rows is not iterable. In the stack trace, find the render function and the line that called it.

The variable `data` belongs to the local scope of loadJobs. Trying to inspect it after execution has finished can produce a reference error in the ordinary console. Pause at the boundary again or inspect the value in the Scope panel. Avoid adding global variables solely to expose local data during debugging.

Change the call in the source file to `render(data.results)`. Save and reload. The status now reads Roles shown: 2. The two titles are still invisible. Keep the first correction. We have evidence that the renderer completed because the status assignment appears after the loop.

## Distinguish missing nodes from hidden nodes

Run these checks after the page finishes loading.

```javascript
const container = document.querySelector("#jobs");
console.log(container.children.length);
console.log([...container.children].map(item => item.textContent));
console.log(getComputedStyle(container).display);
console.log(container.getBoundingClientRect().height);
```

Expect two children, an array containing QA and Dev, a display value of none and a height of zero. The text is present in the document tree. The list generates no layout box under the current display rule. Adding more calls to render would recreate the same hidden elements.

In Elements, expand the unordered list and select its first child. The child may have an ordinary computed display value such as list-item. Inspect its parent as well. A hidden ancestor prevents the entire subtree from appearing even when each child has an otherwise reasonable display setting.

Select the list itself and locate the matching ID rule in Styles. Untick the display declaration. The titles should appear immediately without another request. This provides a direct experiment linking the rule to the symptom. Remove the offending declaration in the actual HTML file and reload. A temporary edit in DevTools alone would disappear on the next load.

## Add explicit handling for empty and malformed results

The corrected page still needs to distinguish a valid empty list from an unexpected response shape. Replace the corrected render call with the following small boundary check inside loadJobs.

```javascript
if (!Array.isArray(data?.results)) {
  throw new Error("Expected a results array");
}
render(data.results);
if (data.results.length === 0) {
  statusLine.textContent = "No open roles today.";
}
```

Try each test fixture independently. Save a copy of the working JSON before changing it so you can restore the original after the experiment.

| JSON body or file condition | Expected visible state |
| --- | --- |
| Original two results | QA and Dev with a count of two |
| An object containing an empty results array | No open roles today |
| An object containing only count | Could not display roles |
| A results property containing a string | Could not display roles |
| File temporarily renamed | Could not display roles and a 404 request |

A string deserves its own test because a string is iterable. Without the array check, the loop can create a separate list item for each character. The code technically completes while producing an obviously incorrect page. A boundary check expresses the actual contract more precisely than relying on whatever values the loop accepts.

## Write a regression check

After restoring the two-role fixture, use a short console check to cover both defects. It verifies the ordered text and checks that the list creates a box with positive height under this page's layout.

```javascript
const board = document.querySelector("#jobs");
const titles = [...board.children].map(node => node.textContent);
console.assert(JSON.stringify(titles) === '["QA","Dev"]');
console.assert(board.getBoundingClientRect().height > 0);
console.assert(document.querySelector("#status").textContent
  === "Roles shown: 2");
```

A positive height alone cannot prove that a person can read the text. An overlapping panel, transparent colour or clipping ancestor can still interfere. Finish with a visual check at a narrow width and a keyboard check for any interactive controls added to the results later.

**Interview follow-up. How would you summarise the diagnosis to a teammate?** The service returned two roles under results. The renderer received the wrapper object and failed before creating rows. Passing the array restored the DOM. A separate rule hid the parent list. Removing it made both rows visible. The regression check now covers both the contents and the layout.

**Which evidence was most useful?** The transition from zero children to two separated the rendering defect from the CSS defect. Keeping that observation in a bug report makes it much easier for someone else to verify each correction independently.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Debugging with Chrome DevTools** | Data exists but remains invisible | Compare the rendered DOM with computed styles |
| [Client and Server Validation](/notes/python-full-stack/client-and-server-validation/) | The form accepts a full batch | Recheck capacity during the server transaction |
| [npm and Vite Basics](/notes/python-full-stack/npm-and-vite-basics/) | CI uses different packages | Commit the lockfile and install from it |

## Interview question

**Where should a breakpoint go?**

Pause immediately after parsing and compare the response shape with the render function's expected argument.

## Practice exercise

Render the two jobs, hide their container through CSS and use Elements to distinguish absent nodes from hidden nodes.

### Check your solution

A data-shape bug leaves the expected child nodes absent. A CSS visibility issue leaves the nodes inspectable while a computed style prevents their display.

## Key takeaways

- Compare the rendered DOM with computed styles.
- DevTools connects visible symptoms to network responses, JavaScript execution and computed styles.

**Next:** [React Hooks, Forms and Routing](/notes/python-full-stack/react-hooks-routing/).
