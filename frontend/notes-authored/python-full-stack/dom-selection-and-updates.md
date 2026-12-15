---
title: DOM Selection and Updates
description: Build a course counter with querySelectorAll, textContent and createElement. Compare static and live DOM collections and test filtering and insertion in Chrome.
---
## The idea in one sentence

**The DOM exposes document nodes as objects that scripts can inspect and update.**

## A practical example

A dashboard should show how many course cards are currently visible.

**Study focus** — DOM manipulation: getElementById, querySelector, addEventListener

Use a practice page and the browser developer tools.

```javascript
const statusLine = document.getElementById("total")
const button = document.querySelector(".refresh")
button.addEventListener("click", () => {
 statusLine.textContent = document.querySelectorAll(".course:not([hidden])").length
})
```

## How it works

Run after the elements exist. Each click queries the current cards and writes a number as text. A missing selector returns null for the single-element lookups.

### A closer look

Scripts executed before the target markup exists cannot find that markup. Place the script after the elements, use a deferred external script or use a module script with its usual deferred execution. For a dynamically inserted control a listener attached to a stable ancestor can avoid repeating initialisation. Always distinguish missing markup from an intentionally empty result collection.

## Define exactly what the dashboard counts

A learner has three course cards. One has been archived, leaving two in the active view. The dashboard heading still says three because the template used the number of records returned by the server. The template was correct when it first ran. The question the dashboard must answer has changed since then.

We need a convention for active cards. In this lab an archived card carries the HTML `hidden` attribute. An active card lacks that attribute. Cards outside the viewport still count, because a student can scroll to them. An unrelated course recommendation in the footer should never count. This definition gives us a selector that is easy to inspect and a predictable result for every operation.

The DOM is the browser's in-memory tree for the current document. A script can read an element, change its attributes and append children. A successful edit appears in the Elements panel immediately. Viewing the original page source still shows the original markup. Reloading starts from that markup again unless some other mechanism has stored the changes.

## Create a small course dashboard

Save this as `courses.html`. Put the script from the next block immediately before the closing body tag. The page includes an intentional fourth course outside the dashboard. It will reveal selectors that search too much of the document.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My active courses</title>
</head>
<body>
  <main>
    <h1>My active courses</h1>
    <p role="status">Active courses: <span id="total"></span></p>
    <button type="button" class="refresh">Refresh count</button>
    <button type="button" id="add">Add practice course</button>
    <button type="button" id="toggle">Toggle SQL archive</button>
    <section id="courses" aria-label="Enrolled courses">
      <article class="course"><h2>Python</h2></article>
      <article class="course" id="sql" hidden><h2>SQL</h2></article>
      <article class="course"><h2>React</h2></article>
    </section>
  </main>
  <aside aria-label="Suggested course">
    <article class="course"><h2>Explore Django</h2></article>
  </aside>
</body>
</html>
```

```javascript
const list = document.getElementById("courses");
const total = document.getElementById("total");
const sql = list.querySelector("#sql");
const refresh = document.querySelector(".refresh");
const add = document.getElementById("add");
const toggle = document.getElementById("toggle");
let serial = 0;

function updateCount() {
  const active = list.querySelectorAll(":scope > .course:not([hidden])");
  total.textContent = String(active.length);
}

function appendCourse(title) {
  const card = document.createElement("article");
  card.className = "course";
  const heading = document.createElement("h2");
  heading.textContent = title;
  card.append(heading);
  list.append(card);
  updateCount();
}

refresh.addEventListener("click", updateCount);
add.addEventListener("click", () => {
  serial += 1;
  appendCourse("Practice " + serial);
});
toggle.addEventListener("click", () => {
  sql.hidden = !sql.hidden;
  updateCount();
});
updateCount();
```

The last call establishes the initial value before the learner touches a button. If you remove it, the status area stays empty until the first action. The other calls keep the displayed value in sync after each change. A status region allows changes to be announced without moving focus away from the button.

The opening example queried the entire document. Try that shorter selector in this page's console. It finds three unhidden cards on initial load because the suggestion qualifies too. Starting at `list` confines the search to the relevant subtree. The `:scope` pseudo-class represents that starting element, and the child combinator restricts matches to direct children. An example card nested inside the description of a course cannot inflate this count.

## Pick the right return type

| Operation | Result when found | Result when absent |
| --- | --- | --- |
| document.getElementById("total") | One element | null |
| list.querySelector(".course") | First matching descendant | null |
| list.querySelectorAll(".course") | Static NodeList | Empty NodeList |
| list.getElementsByClassName("course") | Live HTMLCollection | Live collection of length zero |

The first method expects an ID without a hash. A selector method expects CSS selector syntax. The expression `document.querySelector("total")` looks for an element whose tag name is total. It will miss the span with that ID. A syntactically invalid selector can throw an exception, so a null check alone cannot repair malformed selector syntax.

For a required element, fail close to the lookup if the page structure is broken. A message such as `throw new Error("Missing course list")` gives a maintainer a useful starting point. For an optional recommendation panel, simply skipping setup when the panel is absent may be appropriate. Decide whether the feature can fulfil its purpose without the element.

## Run a snapshot experiment

Reload the page and run this block in the console before clicking any buttons.

```javascript
const area = document.getElementById("courses");
const snapshot = area.querySelectorAll(".course");
const live = area.getElementsByClassName("course");
const initialActive = area.querySelectorAll(".course:not([hidden])");

console.log(snapshot.length, live.length, initialActive.length);
document.getElementById("add").click();
console.log(snapshot.length, live.length, initialActive.length);
document.getElementById("toggle").click();
console.log(document.getElementById("total").textContent);
console.log(snapshot[1].hidden);
```

The first line of output contains 3, 3 and 2. The second contains 3, 4 and 2. The newly appended article is now part of the live collection. Neither earlier query gains a member. After toggling SQL the status text is 4 and the final log is false.

That final result is worth examining carefully. A static NodeList preserves the membership of the original result. It still contains references to actual element objects. The SQL article already belonged to `snapshot`, so reading its current `hidden` property reveals the change. A frozen screenshot of the earlier page could never show that updated property.

When you want to remove every archived card, a static query is convenient. You can visit each member of the original result while removing it from the document. A forward loop through a live collection can skip a neighbour because removing the current item shifts later indices. Convert a live collection to an array before iterating if you need stable membership.

## Create a node, then attach it

The helper `appendCourse` first builds a detached article. A detached node has properties and can already contain children. It becomes part of the course list only when `list.append(card)` runs. Try placing a breakpoint on that line. Inspect `card.isConnected` before and after stepping over the append. In this example the value changes from false to true.

Use the console to call `appendCourse("HTML <em>practice</em>")`. The heading displays the angle brackets and the word inside them literally. Assigning `textContent` gives the heading a text value. It also replaces any existing child nodes of the target. This is why we update the small total span instead of writing a new value into the entire status paragraph and losing the descriptive label.

Suppose you need to show the Python course last. You can append its existing node to the same parent.

```javascript
const courses = document.getElementById("courses");
const python = courses.querySelector(".course");
courses.append(python);
console.log(courses.lastElementChild === python);
```

The result is true. The original node moves to its new position. No duplicate appears and the count stays unchanged. Creating a second independent card requires a new element or a deliberate clone. With a clone, check whether the original contains IDs that would become duplicates.

## Verify a sequence of changes

Start from a fresh page and keep the recommendation visible. Record the status after each interaction. Counting just the cards you see on screen can lead you to include the recommendation, so compare the headings inside the enrolled section specifically.

| Operation in order | Enrolled articles | Active total |
| --- | --- | --- |
| Initial page | 3 | 2 |
| Add practice course | 4 | 3 |
| Toggle SQL archive | 4 | 4 |
| Refresh twice | 4 | 4 |
| Toggle SQL archive again | 4 | 3 |

A refresh should be idempotent here. Performing it twice leaves the same result as performing it once. If the number increases on every refresh, inspect whether the implementation increments a stored counter instead of deriving the value from the current matches.

**Interview follow-up. Does the selector measure actual visibility?** It measures the attribute convention chosen for this dashboard. A parent with `display: none` can hide a whole group without changing any card's own attributes. Pagination can also leave many enrolled courses outside the current DOM. For a total across all result pages, use the count supplied by the data source and label it accordingly.

**When should a script run?** Placing the script after the markup makes the required nodes available during setup. An external classic script loaded with `defer` in the head can also wait for parsing to finish. A script that executes too early may see null even when inspecting the fully loaded page later shows the expected element. Pause where the lookup actually runs and inspect the tree at that moment.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DOM Selection and Updates** | A selector returns null | Verify element existence and script execution order |
| [JavaScript Bindings and Arrows](/notes/python-full-stack/javascript-bindings-and-arrows/) | Callbacks share the last index | Use a block-scoped iteration variable |
| [Browser Events and Forms](/notes/python-full-stack/browser-events-and-forms/) | Enter skips validation | Handle the form submission path consistently |

## Interview question

**Why query again?**

querySelectorAll returns a static snapshot. Later inserted cards do not join a previous result.

## Practice exercise

Create three cards, hide one and confirm two. Insert another card and refresh the count.

### Check your solution

The first click should report two visible courses and the next should report three after insertion. A saved static list would continue reporting the previous snapshot.

## Key takeaways

- Verify element existence and script execution order.
- The DOM exposes document nodes as objects that scripts can inspect and update.

**Next:** [Browser Events and Forms](/notes/python-full-stack/browser-events-and-forms/).
