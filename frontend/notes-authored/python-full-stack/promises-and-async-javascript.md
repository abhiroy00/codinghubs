---
title: Promises and Async JavaScript
description: Trace Promise and async/await execution order, practise error recovery and finally, then prevent slow requests from overwriting newer search results.
---
## The idea in one sentence

**A promise represents eventual settlement and await suspends the surrounding async function until that result is available.**

## A practical example

A loading message must appear before a result arrives.

**Study focus** — Async JavaScript: callbacks, Promises, async/await

Use a practice page and the browser developer tools.

```javascript
async function show() {
 console.log("start")
 const value = await Promise.resolve(8)
 console.log(value)
}
show()
console.log("outside")
```

## How it works

The order is start, outside, eight. Even a fulfilled promise schedules continuation after the current synchronous work. Callbacks passed to then follow a similar scheduling rule.

### A closer look

Use Promise.all for independent requests when the combined result requires every response. One rejection rejects the combined promise without automatically cancelling the other operations. Promise.allSettled is useful when one failed panel can display a local error while the others continue. Sequential awaits are appropriate when a later operation requires the identifier returned by the first.

## Predict which line runs next

An exercise page shows a loading message, asks for a score and then replaces the message with the result. During the wait a student should still be able to open a hint. JavaScript needs a way to describe the remaining work without keeping the current function on the call stack for the entire wait.

A promise is an object you can pass around while the outcome is unknown. It starts pending. It can fulfil with a value or reject with a reason. Once either outcome is settled, calling another settlement function cannot change that outcome. Several consumers can observe the same promise and each can decide how to use the result.

Run this example once in a fresh browser tab. Write down a prediction before reading the output.

```javascript
console.log("A: script begins");
const score = new Promise(resolve => {
  console.log("B: prepare score");
  resolve(8);
  console.log("C: preparation ends");
});

score.then(value => console.log("D: first observer", value));

async function display() {
  console.log("E: display starts");
  const value = await score;
  console.log("F: display resumes", value);
  return value * 10;
}

const percentage = display();
percentage.then(value => console.log("G: percentage", value));
setTimeout(() => console.log("H: timer"), 0);
console.log("I: script ends");
```

```text
A: script begins
B: prepare score
C: preparation ends
E: display starts
I: script ends
D: first observer 8
F: display resumes 8
G: percentage 80
H: timer
```

The promise constructor calls its executor immediately. That explains why B and C appear in the first group. Resolving the score records an outcome. The observer registered with `then` runs later as a microtask. Calling `display` begins ordinary execution and prints E. At the await expression the function suspends and returns a promise to its caller. The surrounding script continues through I.

The first observer was registered before the await continuation, so D precedes F. Returning eighty from the async function fulfils its result promise, which makes the percentage observer eligible to run. The browser can process that new microtask before taking the timer task. A delay of zero schedules a future opportunity to run. It cannot interrupt the currently executing script.

## Draw the boundary around each value

| Expression | Immediate result | Eventual value in this example |
| --- | --- | --- |
| score | Promise object | 8 |
| display() | Another promise | 80 |
| await score inside display | Suspends the function | 8 when execution resumes |
| score.then(x => x + 1) | New promise | 9 |

A common error is to write `const points = display()` and then multiply points by a number. The variable holds a promise. Use an async caller that awaits the result or pass a callback to `then`. Calling `display` twice also starts two executions of its body. If you want two observers of one execution, store the returned promise once and attach both observers to it.

## Build a controlled delay with a failure option

This helper stands in for a slow score service. The caller supplies a result, a delay and an optional failure flag. The timer makes the example repeatable without requiring a server.

```javascript
function later(value, milliseconds, fail = false) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (fail) {
        reject(new Error("Score unavailable"));
        return;
      }
      resolve(value);
    }, milliseconds);
  });
}

async function readScore(fail) {
  let loading = true;
  console.log("Loading", loading);
  try {
    const points = await later(8, 30, fail);
    console.log("Points", points);
    return points;
  } catch (error) {
    console.log("Problem", error.message);
    return null;
  } finally {
    loading = false;
    console.log("Loading", loading);
  }
}

async function compareOutcomes() {
  console.log("Success result", await readScore(false));
  console.log("Failure result", await readScore(true));
}
compareOutcomes();
```

For the successful run expect Loading true, Points 8, Loading false and Success result 8. For the failed run expect Loading true, Problem Score unavailable, Loading false and Failure result null. The cleanup executes even though both branches contain a return. A return inside the finally block itself would override an earlier result or error, so keep this block focused on cleanup.

The catch branch has deliberately converted a rejection into a fulfilled result containing null. The caller needs to understand that convention. If only the outer page knows how to offer a retry, let the error propagate instead. Removing the catch while keeping the finally block preserves cleanup and allows the caller to decide how to present the failure.

Try replacing `return points` with `return 0` for one run. A zero score is still a successful outcome. Code that tests `if (!result)` would treat it like a missing value. An explicit comparison with null preserves that difference.

## Return the work from a promise chain

Imagine that the first operation produces a lesson identifier and the second operation loads its score. The second step depends on the first result. Returning the inner promise lets the following step wait for the score.

```javascript
later("loops", 5)
  .then(id => {
    console.log("Selected", id);
    return later(8, 10);
  })
  .then(points => console.log("Received", points))
  .catch(error => console.log("Could not load", error.message));
```

Delete the return keyword before the second call to `later`. The helper still creates a timer, yet the callback now finishes with undefined. The next step receives undefined before the score is ready. A rejection from that disconnected operation would also fall outside the chain's catch handler. Look for missing returns whenever a log shows a completed action while background work is still running.

## Start independent operations together

A dashboard needs a student name and a progress percentage. Neither value depends on the other. The following function starts both delays before waiting for their combined outcome.

```javascript
async function dashboard() {
  const nameTask = later("Meera", 40);
  const progressTask = later(75, 10);
  const [name, progress] = await Promise.all([nameTask, progressTask]);
  console.log("Dashboard", name, progress);
}
dashboard();
```

Progress becomes available first. The combined result still follows the order of the input promises. The logged name is Meera and the progress is 75. With idealised delays of forty and ten milliseconds, the overlapping wait is roughly forty milliseconds plus scheduling overhead. Starting the second timer only after awaiting the first would require roughly fifty. Exact timings depend on the browser's other work.

If either operation rejects, the combined promise rejects. The other operation can continue running. A dashboard that can display each panel independently might use `Promise.allSettled` and inspect each outcome's status before rendering it. Choose the combination according to what the page can meaningfully show when some data is missing.

## Prevent an older result from replacing a newer one

A learner searches for “py” and then quickly types “python”. The first search takes longer. If each completion unconditionally updates the same display, the old query wins simply because it finished last. Reproduce this by giving the shorter query a longer artificial delay.

```javascript
let latest = 0;
let displayed = "";

async function searchLessons(query, wait) {
  const ticket = ++latest;
  const answer = await later(query, wait);
  if (ticket !== latest) {
    console.log("Ignored", answer);
    return;
  }
  displayed = answer;
  console.log("Showing", displayed);
}

async function raceDemo() {
  const first = searchLessons("py", 80);
  const second = searchLessons("python", 10);
  await Promise.all([first, second]);
  console.assert(displayed === "python");
}
raceDemo();
```

The two invocations receive tickets one and two. The second result arrives while two is current and updates the display. The first arrives after that, sees its outdated ticket and exits. Expected messages are Showing python and Ignored py. Swap the delays and run the example again. The final display should still represent the most recent request.

This check controls which result can update the page. Both timers still run. If the real interface has an error banner or a loading indicator, an older request must also check its ticket before changing either of those. Otherwise a late failure could cover a newer successful result with an irrelevant warning.

## Interview discussion

**Does await move an expensive calculation to another thread?** An async function executes synchronous code on its calling thread until it reaches a suspension point. A long calculation before the first await can still delay input handling. In a browser, consider moving substantial independent computation to a worker or breaking it into appropriately scheduled chunks.

**Why can a loading label disappear before anyone sees it?** Updating a text node changes the document immediately, but painting happens at rendering opportunities. A sequence of already fulfilled promises can run through many microtasks before a frame appears. Test with a realistic delay and inspect both the intermediate state and the final result.

**How would you test this without relying on exact milliseconds?** Record the messages into an array and check their relative order after awaiting the operation. For the race exercise, the meaningful assertion concerns the final query. A busy laptop might delay both callbacks while preserving that result.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Promises and Async JavaScript** | One rejection blanks every panel | Handle independent panel outcomes separately |
| [JavaScript Arrays and Objects](/notes/python-full-stack/javascript-arrays-and-objects/) | Salary order looks alphabetical | Give the numeric sort an explicit comparator |
| [Fetch GET and POST Requests](/notes/python-full-stack/fetch-get-and-post-requests/) | A 404 appears as success | Check response.ok before reporting success |

## Interview question

**How do you surface rejection?**

Await inside try and catch or return the promise to a caller that handles it.

## Practice exercise

Replace resolve with reject and add a finally block to reset loading. Predict the message order.

### Check your solution

The rejection enters the error handler after synchronous logging. Cleanup should run whether the operation succeeds or fails, leaving no indefinite loading indicator.

## Key takeaways

- Handle independent panel outcomes separately.
- A promise represents eventual settlement and await suspends the surrounding async function until that result is available.

**Next:** [Fetch GET and POST Requests](/notes/python-full-stack/fetch-get-and-post-requests/).
