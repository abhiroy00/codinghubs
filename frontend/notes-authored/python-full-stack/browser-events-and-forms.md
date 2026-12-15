---
title: Browser Events and Forms
description: Trace browser events through a search form. Compare Enter and click submission, inspect FormData, delegate result actions and test keyboard-friendly previews.
---
## The idea in one sentence

**Events announce interactions and propagate through the document so ancestors can coordinate responses.**

## A practical example

A search should work from both a mouse click and the Enter key.

**Study focus** — Events: click, submit, keypress, mouseover

Use a practice page and the browser developer tools.

```javascript
document.querySelector("form").addEventListener("submit", event => {
 event.preventDefault()
 console.log(new FormData(event.currentTarget).get("q"))
})
```

## How it works

Submitting a valid form prints its named field without navigating. A button-only click listener would miss some submission paths. Use keydown for shortcuts instead of legacy keypress.

### A closer look

Event delegation is useful when results are replaced after every search. Listen on the stable list and find the nearest matching button from the event target. Clicking a nested icon can make the icon the target while the list remains currentTarget. Check that the matched button belongs to the intended container before acting on its associated record.

## Start from the action a student wants to perform

A learner types “python” in a lesson search box and presses Enter. Another learner enters the same phrase and activates the Search button. Both expect identical results. A third learner clears the field and presses Enter again. This time the page should explain that a search term is required.

There are several events involved in each interaction. A keyboard can generate a sequence of key events. A pointer can generate movement, press, release and click events. The form provides a higher-level event for the action we care about. Listening for submission lets the browser handle the mechanics of activating the form, including native constraint checks.

This exercise searches three local lessons. Each result has a button that updates a preview. We will replace the result buttons after every search while keeping exactly one set of listeners on their parent.

## Build the search and preview regions

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Search practice lessons</title>
</head>
<body>
  <main>
    <h1>Practice lessons</h1>
    <form id="search">
      <label for="term">Lesson title</label>
      <input id="term" name="q" required>
      <button type="submit">Search</button>
      <button type="reset">Clear</button>
    </form>
    <p id="summary" role="status">Enter a topic to begin.</p>
    <ul id="matches"></ul>
    <section aria-labelledby="preview-heading">
      <h2 id="preview-heading">Lesson preview</h2>
      <p id="preview">Choose a result.</p>
    </section>
  </main>
</body>
</html>
```

The field has an ID and a name. The label uses the ID to identify its control. The form data uses the name as the key. Remove the name temporarily and inspect the collected data after submitting a valid term. You can still focus the input through its label, yet the entry for `q` disappears. These two attributes serve independent purposes.

Put the following script just before the closing body tag. The course data remains unchanged between searches. Only the result list and the explanatory text need to change.

```javascript
const lessons = [
  { id: "loops", title: "Python loops", detail: "Repeat a calculation." },
  { id: "files", title: "Python files", detail: "Read lines from a file." },
  { id: "grid", title: "CSS Grid", detail: "Arrange a set of cards." }
];

const form = document.querySelector("#search");
const term = document.querySelector("#term");
const summary = document.querySelector("#summary");
const matches = document.querySelector("#matches");
const preview = document.querySelector("#preview");

function clearResults() {
  matches.replaceChildren();
  preview.textContent = "Choose a result.";
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const query = String(data.get("q") ?? "").trim().toLowerCase();
  clearResults();
  if (!query) {
    summary.textContent = "Type a lesson title using more than spaces.";
    term.focus();
    return;
  }
  const found = lessons.filter(item =>
    item.title.toLowerCase().includes(query)
  );
  for (const item of found) {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.lesson = item.id;
    const label = document.createElement("span");
    label.textContent = item.title;
    button.append(label);
    row.append(button);
    matches.append(row);
  }
  summary.textContent = "Matching lessons: " + found.length;
});

form.addEventListener("reset", () => {
  clearResults();
  summary.textContent = "Enter a topic to begin.";
});
```

Try a mixed-case query with spaces on both sides. The form still shows the user's original spelling. The comparison uses a trimmed, lowercase copy. Searching for `PYTHON` returns two results. Searching for `grid` replaces them with one result. Searching for `database` leaves the list empty and announces zero matches.

Native required validation catches an empty string. A string containing three spaces has characters, so it can pass that initial check. The additional trim step handles the distinction between a nonempty field and a meaningful query. In the blank case the browser can prevent submission before your handler ever runs. Set a breakpoint on the first line of the handler and compare both cases.

## Follow a click through the document tree

Select the text inside a result button. The innermost element receiving the click may be the span. The button contains that span, the list item contains the button, and the list contains the item. A click travels through a capture phase towards the target and then bubbles back through its ancestors. The list can observe events originating from multiple descendants.

Add this code after the first script. One function locates the action and looks up its associated lesson. The second part connects it to three ways of expressing interest in a result.

```javascript
function showPreview(event) {
  const origin = event.target;
  if (!(origin instanceof Element)) return;
  const button = origin.closest("button[data-lesson]");
  if (!button || !event.currentTarget.contains(button)) return;
  const item = lessons.find(entry => entry.id === button.dataset.lesson);
  if (item) preview.textContent = item.detail;
}

matches.addEventListener("click", showPreview);
matches.addEventListener("focusin", showPreview);
matches.addEventListener("mouseover", showPreview);
```

The `target` identifies where the event originated. The `currentTarget` identifies the object whose listener is running. Here the current target is always the list during the handler. The closest matching ancestor might be the button itself or the button surrounding a span. Clicking unused space in the list finds no relevant action and leaves the preview alone.

This pattern is called event delegation. The list survives every call to `replaceChildren`. Its descendants can be discarded and created again without registering new handlers on each button. If you replaced the list element itself, its listeners would stay attached to the old list. That difference explains many cases where a control works on the first search and becomes unresponsive on the second.

## Observe capture and bubbling in the console

Run this snippet after loading the example. Search for Python, then click the text inside the first result. Each log copies the tag names immediately so that you can inspect them later.

```javascript
const results = document.querySelector("#matches");
function trace(event) {
  console.log(event.eventPhase, event.target.tagName,
    event.currentTarget.tagName);
}
results.addEventListener("click", trace, true);
results.addEventListener("click", trace);
```

When the span receives the click, expect `1 SPAN UL` followed by `3 SPAN UL`. The first listener opted into capture with its third argument. The second runs during bubbling. Clicking the padding of the button can produce BUTTON in the middle instead. The preview should work either way.

Remove both diagnostic listeners with `results.removeEventListener("click", trace, true)` and `results.removeEventListener("click", trace)`. The capture setting participates in identifying which registration to remove. Keeping a reference to the function makes this cleanup straightforward.

## Separate browser defaults from propagation

The search handler calls `preventDefault()` because this demonstration can answer the query without leaving the current page. An ancestor can still observe the submission. Add a submit listener on the document and inspect `event.defaultPrevented`. During ordinary bubbling from the handled form the value should be true.

A call to `stopPropagation()` addresses a different issue. It prevents further travel of the event through the tree. It does not by itself cancel the form navigation. Before using it, identify which ancestor has an unwanted response. Often a more precise check inside that ancestor will preserve useful behaviour elsewhere.

A reset button has its own default action. The example lets the browser restore the original field value while the reset listener clears the custom results. If you read the field during that listener, you may still see the previous value because the reset action has yet to complete. Clearing the independent result region avoids relying on that timing.

## Test with more than one input method

| Interaction | Expected observation |
| --- | --- |
| Submit Python with Enter | Two result buttons |
| Submit Python with Search | Same two buttons |
| Tab onto the first result | Preview describes a calculation |
| Hover over the second result | Preview describes reading lines |
| Activate the nested label | Matching preview stays available |
| Use Clear | Empty field and initial message |
| Submit only spaces | Guidance and focus on the input |

The preview only displays information. Moving a pointer over a result should never enrol a student or discard a draft. A touch user can activate the button, and a keyboard user can reach it through ordinary focus navigation. Because `mouseover` may fire again when the pointer crosses nested elements, the preview function simply writes the same short description again. Expensive work would need a more selective trigger.

**Interview follow-up. How would another script start the same search?** Use `form.requestSubmit()` to ask the browser to perform the usual submission process, including validation and the submit event. Calling the low-level `form.submit()` method directly skips those steps. Test with an empty field before deciding which path matches the intended behaviour.

**How do multiple selected checkboxes reach the handler?** Give related checkboxes the same name and collect their submitted values with `data.getAll("topic")`. A single `get` retrieves only the first entry. Unchecked boxes contribute no entry, so an empty array is a useful representation of a search with no topic filter.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Browser Events and Forms** | Enter skips validation | Handle the form submission path consistently |
| [DOM Selection and Updates](/notes/python-full-stack/dom-selection-and-updates/) | A selector returns null | Verify element existence and script execution order |
| [JavaScript Arrays and Objects](/notes/python-full-stack/javascript-arrays-and-objects/) | Salary order looks alphabetical | Give the numeric sort an explicit comparator |

## Interview question

**Does preventing the default stop bubbling?**

No. Propagation and the browser default action are independent.

## Practice exercise

Log target and currentTarget on a parent. Pair a mouseover preview with keyboard focus support.

### Check your solution

The parent remains currentTarget throughout its handler. The originating child is target. Keyboard activation should expose the same information without requiring hover.

## Key takeaways

- Handle the form submission path consistently.
- Events announce interactions and propagate through the document so ancestors can coordinate responses.

**Next:** [JavaScript Arrays and Objects](/notes/python-full-stack/javascript-arrays-and-objects/).
