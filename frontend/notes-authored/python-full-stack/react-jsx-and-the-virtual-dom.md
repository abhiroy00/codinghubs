---
title: React, JSX and the Virtual DOM
description: Learn React and JSX with an interactive seat counter. Compare rendering with DOM updates, inspect node identity and test the last booking and sold-out states.
---
## The idea in one sentence

**React describes screens as trees of elements derived from current data.**

## A practical example

A seat counter should show the remaining number after a booking.

**Study focus** — React introduction: what is React, virtual DOM, JSX syntax

Assume a React project with the named components and hooks imported.

```jsx
function Seats({ total, booked }) {
 return <p>{total - booked} seats left</p>
}
<Seats total={12} booked={5} />
```

## How it works

The expression evaluates to seven. React reconciles the new element tree with the previous one and commits necessary DOM changes. JSX braces enter JavaScript expression mode.

### A closer look

A render should behave like a calculation. If rendering a card increments a shared counter or writes to storage, a repeated render can duplicate the effect. Keep derived values in local expressions and put user-triggered writes in event handlers. Rendering a course title as plain JSX text also avoids the risks of injecting raw HTML.

## Start with two pictures of the same screen

A workshop has twelve seats. Five are booked when a student opens the page. After another booking the page should show six remaining places. Sketch the two screens side by side. The heading, workshop name and button label stay the same. One number changes. On the final booking two things change together. The availability message says Sold out and the booking button becomes unavailable.

In ordinary DOM code you might find the paragraph, replace its text and then find the button to set its disabled property. Every action that changes the number of bookings would need to keep those two elements consistent. A cancellation, a reset or an update from a server could easily miss one of them.

With React you describe how the paragraph and button should look for a given number of bookings. The same calculation applies whether the number increased or decreased. The current count is the input. The message and button state are outputs. This distinction will help you decide what information the component actually needs to remember.

## Read JSX as a JavaScript expression

The opening example looks like HTML embedded in a function. JSX is a syntax extension that a build tool transforms into JavaScript. Evaluating the expression creates a description of an element. The result can be stored in a variable, passed to another function or returned as part of a larger description.

```jsx
const batch = { title: "Python essentials", total: 12, booked: 5 };
const heading = <h1>{batch.title}</h1>;
const availability = <Seats total={batch.total} booked={batch.booked} />;

const panel = (
  <section className="workshop">
    {heading}
    {availability}
  </section>
);
```

The lowercase name `section` describes a browser element. The capitalised name `Seats` refers to a JavaScript binding in scope. A typo such as `seats` changes the meaning of the expression. React will treat that lowercase tag as a host element and your calculation will never run.

The braces around `batch.total` ask JavaScript to evaluate an expression. With quotes around the same characters, the component would receive the literal text “batch.total”. A numeric prop such as `total={12}` also differs from `total="12"`. Subtraction may hide that error through numeric conversion. Addition can expose it when a string and a number join together as text.

A JSX expression may contain another expression in braces. An ordinary if statement belongs before the return. When two adjacent elements must travel together, wrap them in a parent or use a fragment written as `<>...</>`. A fragment groups the children without adding a wrapper element to the browser tree.

## Build a working seat counter

Use the practice project or put the following code in `src/App.jsx` in a React starter. The [Vite setup lesson](/notes/python-full-stack/react-project-setup-with-vite/) shows how to mount the component. This counter is a local simulation. Reloading restores five bookings.

```jsx
import { useState } from "react";

function Seats({ remaining }) {
  const message = remaining === 0
    ? "Sold out"
    : remaining === 1
      ? "1 seat left"
      : remaining + " seats left";

  return <p id="availability" role="status">{message}</p>;
}

export default function App() {
  const capacity = 12;
  const [booked, setBooked] = useState(5);
  const remaining = capacity - booked;

  function bookOne() {
    setBooked(previous => Math.min(capacity, previous + 1));
  }

  return (
    <main>
      <h1>Python essentials</h1>
      <Seats remaining={remaining} />
      <button type="button" disabled={remaining === 0} onClick={bookOne}>
        Book one seat
      </button>
      <button type="button" onClick={() => setBooked(5)}>
        Reset demo
      </button>
      <label>
        Question for the instructor
        <input name="question" />
      </label>
    </main>
  );
}
```

This version changes the child component's input. The parent already needs the remaining count to decide whether the button is available. Computing that value once in the parent gives both controls the same answer. The child now handles the wording, including the singular form for one seat.

The call to `useState` gives the parent a remembered value and a function for requesting an update. The initial five applies when this instance starts. Clicking the button supplies a calculation that receives the previous booking count and returns the next one. The upper bound keeps this demonstration within capacity. A shared booking service would still need to decide whether an actual seat was available.

Notice the difference between `onClick={bookOne}` and `onClick={bookOne()}`. The first passes a function for React to call after a click. The second calls the function while calculating the page. That would request another update while rendering and could produce a loop before the learner has touched a button.

## Trace one update from click to paint

1. The browser delivers a click to the enabled booking button. The handler requests an update to the booked count.
2. React processes the requested change. For the first click, the updater receives five and returns six.
3. During rendering, the parent calculates twelve minus six. The child produces a paragraph whose message reads “6 seats left”.
4. React compares the new description with the previous one. The same paragraph still belongs at the same position. Its message differs.
5. During the commit, React applies the necessary changes to the browser DOM. The browser can then perform layout and paint the updated screen.

The term **virtual DOM** is often used for the in-memory description and comparison involved in this process. It is a useful mental model for reasoning about what stays the same. It does not imply that React creates a second visible browser document or that a comparison is always faster than a hand-written DOM operation.

Rendering answers what the interface should contain. A commit applies the chosen changes. A browser paint makes the visual result available on screen. A console log at the top of the component tells you that the calculation ran. It cannot tell you how many elements the browser replaced or how many frames a student saw.

## Inspect the identity of the paragraph

Type a short question in the input. In the browser console, save references to two elements before clicking the booking button.

```javascript
const priorStatus = document.querySelector("#availability");
const priorField = document.querySelector('[name="question"]');
const originalMessage = priorStatus.textContent;
```

Click Book one seat once, then evaluate the next block without refreshing the page.

```javascript
console.table({
  before: originalMessage,
  after: priorStatus.textContent,
  sameParagraph: priorStatus === document.querySelector("#availability"),
  sameField: priorField === document.querySelector('[name="question"]'),
  draft: priorField.value
});
```

Expect the original string to say seven seats left and the current text to say six. Both identity comparisons should be true. The draft should still contain your question. The saved string captured an earlier value. The saved element reference continues to point to the live paragraph, so reading its text now gives the updated value.

For a second experiment add `key={booked}` to the input. Save the file, wait for the page to settle and type a new question. Click the booking button again. The changing key gives the input a new identity on each booking. The draft disappears as React creates a fresh input. Remove the key after the experiment. A student's question should survive unrelated availability updates.

## Check the boundaries of the calculation

| Booked | Remaining | Message | Booking action |
| --- | --- | --- | --- |
| 5 | 7 | 7 seats left | Enabled |
| 10 | 2 | 2 seats left | Enabled |
| 11 | 1 | 1 seat left | Enabled |
| 12 | 0 | Sold out | Disabled |
| Reset to 5 | 7 | 7 seats left | Enabled |

The transition from two to one checks grammar. The transition from one to zero checks the relationship between two separate elements. Reset verifies that the disabled state can be reversed. Test all three transitions even if the first click already looks correct.

Suppose an imported record reports thirteen bookings against twelve seats. The local updater cannot produce this state, but a data source might supply it. Decide how to present inconsistent records before displaying them. A useful classroom exercise is to show “Availability unavailable” and disable booking when either number is invalid. That keeps an inconsistent record distinguishable from a legitimately full workshop.

**Interview follow-up. Why avoid a separate state value for the message?** A message stored independently would have to be updated whenever the count changed, including on reset. The wording can be calculated entirely from the remaining count. Deriving it keeps all three cases in one place and makes each case easy to test.

**Can the component return different descriptions without changing the paragraph type?** Yes. The example changes the text inside a stable paragraph. If the sold-out branch returned a different element type at that position, React could replace that part of the tree. Whether that matters depends on what state or browser behaviour should survive the transition.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React, JSX and the Virtual DOM** | A calculation changes data during render | Move the mutation into an explicit event |
| [React Functions and Classes](/notes/python-full-stack/react-functions-and-classes/) | A field resets on parent updates | Keep component definitions stable at module level |
| [React Project Setup with Vite](/notes/python-full-stack/react-project-setup-with-vite/) | The root is missing | Match the entry selector to the HTML mount point |

## Interview question

**Does rendering always rewrite the DOM?**

A component can run again while producing identical output that requires no visible change.

## Practice exercise

Render a sold-out message at zero and inspect the text node as booked changes.

### Check your solution

Five remaining seats should be announced as a number. Once booked equals total the visible branch should show sold out and contain no negative availability message.

## Key takeaways

- Move the mutation into an explicit event.
- React describes screens as trees of elements derived from current data.

**Next:** [React Project Setup with Vite](/notes/python-full-stack/react-project-setup-with-vite/).
