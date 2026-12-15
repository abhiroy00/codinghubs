---
title: Client and Server Validation
description: Test HTML number constraints and server validation in a seat booking lab. Handle stale availability, explain field errors and prevent conflicting reservations.
---
## The idea in one sentence

**Browser constraints give quick feedback and server validation protects the stored data.**

## A practical example

A student selects five seats while only three remain.

**Study focus** — Form validation: client-side and server-side strategies

Use a practice page and the browser developer tools.

```html
<label for="seats">Seats</label>
<input id="seats" name="seats" type="number" required min="1" max="5" step="1">
```

## How it works

The browser accepts five because the static limit allows it. The server must parse an integer, check available inventory and reserve seats atomically against concurrent changes.

### A closer look

An effective error message says what happened and how to correct it. Associate the explanation with the input and set aria-invalid after validation fails. On a long form summarise multiple errors with links to the corresponding controls. Preserve valid entries during a retry and recheck the server's current capacity before confirming success.

## Separate three questions about a booking

A classroom accepts bookings for one to five participants. The page opened when five seats were free. A group of two then booked through a different device. A student still looking at the first page requests five places. The number is well formed, the group size is within the workshop policy, and the classroom has only three places left.

Think about three questions separately. Can we interpret the submitted value as a count? Does the count satisfy the policy for a single booking? Can this particular batch accommodate the group at the moment the reservation is made? The answers can change independently. A fixed maximum can express the group policy while a live availability check answers the final question.

This exercise uses a local JavaScript function as a stand-in for the server. Its purpose is to make the decisions observable in a browser. The local counter is shared only by calls inside the same page. It cannot coordinate two browsers. The final section translates the exercise into a database operation for a real application.

## Create a field that explains its limits

Save the following markup as `booking.html`. The hint describes the stable policy. A separate paragraph holds a specific error for the number field. A status region reports a completed booking without requiring the user to find a message elsewhere on the page.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Reserve classroom seats</title>
</head>
<body>
  <main>
    <h1>Saturday Python lab</h1>
    <form id="booking">
      <label for="seats">Number of participants</label>
      <input type="number" required min="1" max="5" step="1"
             id="seats" name="seats"
             aria-describedby="hint problem">
      <p id="hint">Choose one to five participants per booking.</p>
      <p id="problem" role="alert"></p>
      <button type="submit">Reserve seats</button>
    </form>
    <p id="outcome" role="status"></p>
  </main>
</body>
</html>
```

Try entering values without adding any script yet. Use the browser console to inspect the field's validity flags. The following helper sets a candidate value and returns a plain object containing the flags of interest.

```javascript
const field = document.getElementById("seats");
function inspectValue(value) {
  field.value = value;
  const state = field.validity;
  return {
    value,
    missing: state.valueMissing,
    low: state.rangeUnderflow,
    high: state.rangeOverflow,
    fractional: state.stepMismatch,
    valid: state.valid
  };
}
console.table(["", "0", "1.5", "3", "5", "6"].map(inspectValue));
field.value = "";
```

| Candidate | Browser result | Reason |
| --- | --- | --- |
| Blank | Invalid | Required field has no value |
| 0 | Invalid | Below the minimum |
| 1.5 | Invalid | Falls between permitted steps |
| 3 | Valid | Whole count inside the range |
| 5 | Valid | Exactly the policy maximum |
| 6 | Invalid | Above the maximum |

Read the flags before adding custom validity messages. An earlier custom error can keep a field invalid after its numeric value changes. The browser exposes several flags because multiple rules can be relevant to the same field.

## Define the service contract

In this example the browser sends a JSON number. The receiving function accepts an integer between one and five. It returns an object containing an HTTP-style status and either an explanatory message or the confirmed count. This makes the distinction between malformed input and a change in availability explicit.

```javascript
function classroom(initialSeats) {
  let available = initialSeats;
  return function reserve(count) {
    if (!Number.isInteger(count) || count < 1 || count > 5) {
      return { status: 400, message: "Enter a whole number from 1 to 5." };
    }
    if (count > available) {
      return {
        status: 409,
        remaining: available,
        message: "Only " + available + " seats remain."
      };
    }
    available -= count;
    return { status: 201, booked: count, remaining: available };
  };
}

const reserveSeats = classroom(3);
```

Observe that the function checks its own input before subtracting anything. A phone client and a desktop form can produce different representations. The string `"3"` and the number `3` have different types. A service designed for JSON numbers can reject the string. An endpoint designed for ordinary form submissions receives text and should parse it according to an explicit rule before applying the same numeric checks.

Try the following sequence on a separate service instance. That keeps the main exercise's three available seats intact.

```javascript
const trial = classroom(3);
console.log(trial("3").status);
console.log(trial(1.5).status);
console.log(trial(5).status);
console.log(trial(2).remaining);
console.log(trial(2).status);
console.log(trial(1).remaining);
```

Expect 400, 400, 409, 1, 409 and 0. The unsuccessful attempts leave the supply unchanged. The last successful booking consumes the one remaining place. A condition that rejected a count equal to the available supply would incorrectly prevent the last seat from being sold.

## Connect field feedback to the result

Place the classroom function and its main instance before the following script at the end of the page. The diagnostic snippets are optional. The input's `valueAsNumber` supplies the numeric value used by our practice service.

```javascript
const form = document.querySelector("#booking");
const seats = form.elements.namedItem("seats");
const problem = document.querySelector("#problem");
const outcome = document.querySelector("#outcome");
const submit = form.querySelector("button");

function clearIssue() {
  seats.setCustomValidity("");
  seats.removeAttribute("aria-invalid");
  problem.textContent = "";
}

seats.addEventListener("input", () => {
  clearIssue();
  outcome.textContent = "";
});

form.addEventListener("submit", event => {
  event.preventDefault();
  const result = reserveSeats(seats.valueAsNumber);
  if (result.status !== 201) {
    const guidance = result.remaining === 0
      ? "This batch is full. Choose another session."
      : result.message;
    seats.setCustomValidity(guidance);
    seats.setAttribute("aria-invalid", "true");
    problem.textContent = guidance;
    seats.focus();
    if (result.remaining === 0) submit.disabled = true;
    return;
  }
  clearIssue();
  outcome.textContent = "Reserved: " + result.booked
    + ". Remaining: " + result.remaining + ".";
  submit.disabled = true;
  seats.readOnly = true;
});
```

Start with five and submit. Native constraints permit the attempt, but the service returns a conflict. The input still contains five, the message says only three seats remain and focus returns to the field. Replace five with three. The input listener clears the previous custom validity message. The second submission succeeds and displays the confirmed count.

Try removing the call that clears custom validity and repeat the sequence on a fresh page. The second submission may never reach the submit listener. The browser still sees a custom error and stops the action during constraint validation. Clearing that state only inside the submit listener would be too late. This is a useful example of a bug that becomes visible only after the first failed attempt.

The exercise locks the form after one successful reservation. A real page could instead show a booking reference and provide an explicit action to start another booking. Keep the completed confirmation visible so a user can tell whether the previous action succeeded.

## Reason about concurrent requests

Imagine two service processes each reading a remaining count of three. The first group wants two places. The second group also wants two. If both processes check availability separately before either records its change, both could promise seats even though only three exist.

One approach is to ask the database to conditionally subtract the requested amount in a single update. The following SQL sketch uses named placeholders for values supplied by the application. The exact placeholder format depends on the database driver.

```sql
UPDATE batches
SET remaining = remaining - :requested
WHERE id = :batch_id
  AND remaining >= :requested;
```

The application first validates the positive count and identifies the appropriate batch. It checks how many rows were updated. One matching row means the subtraction succeeded. Zero rows can mean insufficient seats or an unknown batch. The service needs enough context to distinguish those outcomes before choosing the response.

Record the reservation and the inventory change in the same transaction. If creating the reservation fails, roll back the subtraction as well. A database constraint that prevents a negative remaining count provides another check on the final state. In a concurrency test, start with three seats and send two requests for two places each. Verify one success, one refusal, one remaining seat and one stored reservation.

**Interview follow-up. Why keep browser checks when the service repeats them?** The browser can explain an empty or fractional value immediately, before a network round trip. The service sees requests from every client and can apply the shared rules to the current data. Each check improves a different part of the booking experience.

**What should happen when the network disappears during submission?** Preserve the entered count and explain that confirmation is unavailable. A lost reply cannot establish whether the transaction completed. Provide a way to check existing bookings before repeating the request.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Client and Server Validation** | The form accepts a full batch | Recheck capacity during the server transaction |
| [npm and Vite Basics](/notes/python-full-stack/npm-and-vite-basics/) | CI uses different packages | Commit the lockfile and install from it |
| [Debugging with Chrome DevTools](/notes/python-full-stack/debugging-with-chrome-devtools/) | Data exists but remains invisible | Compare the rendered DOM with computed styles |

## Interview question

**Why can a valid form fail?**

Business state may change after the page loads. Preserve entered values and explain the new limit.

## Practice exercise

Test blank, zero, fractional and valid input. Simulate a stale maximum and show an accessible field-level error.

### Check your solution

Blank, zero and fractional values fail the stated browser constraints. A valid integer within the displayed range can still receive an updated maximum from the server.

## Key takeaways

- Recheck capacity during the server transaction.
- Browser constraints give quick feedback and server validation protects the stored data.

**Next:** [Debugging with Chrome DevTools](/notes/python-full-stack/debugging-with-chrome-devtools/).
