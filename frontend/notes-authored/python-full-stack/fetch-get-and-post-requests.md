---
title: Fetch GET and POST Requests
description: Practise Fetch GET and POST with a mock enrolment API. Encode queries, check response status, handle empty bodies and test recovery from 409 and offline errors.
---
## The idea in one sentence

**Fetch resolves to a response whose status and body must be handled separately.**

## A practical example

A registration form displays success even when the server rejects a full batch.

**Study focus** — Fetch API: GET, POST requests to REST endpoints

Use a practice page and the browser developer tools.

```javascript
async function register(batch) {
 const response = await fetch("/api/enrolments/", {
  method: "POST", headers: {"Content-Type": "application/json"},
  body: JSON.stringify({batch})
 })
 if (!response.ok) throw Error(String(response.status))
 return response.json()
}
```

## How it works

For a JSON success the caller receives the parsed record. A 409 raises an error before parsing. Use a GET query to read availability and include required credentials and CSRF protection for real writes.

### A closer look

Retrying a failed request requires understanding the operation. A lost response from a registration POST may mean the server already created the record. Repeating it blindly can create a duplicate. Keep a stable submission identifier where the server supports idempotency and retrieve the existing result after uncertainty. A pure availability GET is simpler to repeat.

## Model a registration conversation

A learner opens the evening Python batch and sees one available seat. Before they confirm, another learner reserves the final place. The original availability message was accurate when the page loaded. The later registration attempt must still handle a different outcome.

We will model two operations. A GET reads the availability for a named workshop. A POST submits a registration request. The example uses a local function that returns browser Response objects. It never contacts a live service or creates a real registration. This makes it possible to reproduce a conflict repeatedly and inspect the exact data passed to each operation.

| Operation | Example outcome | Useful response from the interface |
| --- | --- | --- |
| Read availability | 200 with one seat | Show the count and offer registration |
| Create registration | 201 with a reference | Display the reference |
| Create after the last seat goes | 409 with a reason | Refresh availability and offer another batch |
| Save a preference | 204 with no body | Confirm completion without reading JSON |
| Connection fails | No response | Explain that the result is unknown |

A browser can receive a complete HTTP response describing a rejected request. Fetch normally fulfils its promise with that response even when the status is outside the successful range. A failure to obtain a response follows a different path. The distinction determines where we look for an error and what we can safely tell the learner.

## Construct a GET query from a real value

Suppose the workshop label is `Python & SQL`. An ampersand in a query normally separates entries. If you concatenate the label directly into a query string, a parser can split the value in the middle. Let a URL object encode the name and value.

```javascript
function availabilityURL(batch) {
  const url = new URL("/api/availability/", "https://classes.example");
  url.searchParams.set("batch", batch);
  url.searchParams.set("campus", "New Delhi");
  return url;
}

const lookup = availabilityURL("Python & SQL");
console.log(lookup.pathname);
console.log(lookup.search);
console.log(lookup.searchParams.get("batch"));
```

```text
/api/availability/
?batch=Python+%26+SQL&campus=New+Delhi
Python & SQL
```

The browser serialises the literal ampersand as an encoded character. Reading the parameter through the same API gives back the original label. The example domain is just a base for building URLs in memory. When working on an actual application, choose the base used by that application's API client.

## Create a repeatable test service

Run the remaining blocks in the same page as the URL helper. Each call to `makeService` creates a separate seat counter. The optional mode simulates a connection failure or a successful empty response. Only the local variables inside this exercise change.

```javascript
function jsonReply(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function makeService(mode = "normal") {
  let remaining = 1;
  return async function request(input, options = {}) {
    if (mode === "offline") throw new TypeError("No connection");
    const url = new URL(input, "https://classes.example");
    const method = options.method ?? "GET";
    if (method === "GET" && url.pathname === "/api/availability/") {
      return jsonReply({
        batch: url.searchParams.get("batch"), remaining
      }, 200);
    }
    if (method === "POST" && url.pathname === "/api/enrolments/") {
      const data = JSON.parse(options.body);
      if (data.batch !== "Python & SQL") {
        return jsonReply({ message: "Unknown batch" }, 400);
      }
      if (remaining === 0) {
        return jsonReply({ message: "Batch full" }, 409);
      }
      remaining -= 1;
      if (mode === "empty") return new Response(null, { status: 204 });
      return jsonReply({ reference: "REG-17" }, 201);
    }
    return jsonReply({ message: "Route missing" }, 404);
  };
}
```

The service deliberately models a single workshop. A GET echoes the label and reports the shared remaining count. A POST accepts only the expected label. This simplified arrangement is enough to practise the browser's handling of responses. Real registration systems also need a persistent data store and coordination between simultaneous requests.

Notice that the helper constructs a new Response every time. Reading a response body consumes its stream. Returning the same Response object to a second test could make that test fail even when the client logic is correct. Reusing a function that creates fresh responses avoids this accidental coupling.

## Read the body once and retain the status

```javascript
class RequestProblem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readReply(response) {
  if (response.status === 204) return null;
  const type = response.headers.get("content-type") ?? "";
  const isJSON = type.split(";")[0].trim().toLowerCase()
    === "application/json";
  const data = isJSON ? await response.json() : null;
  if (!response.ok) {
    throw new RequestProblem(
      response.status,
      data?.message ?? "Request failed"
    );
  }
  if (!isJSON) throw new Error("Expected a JSON reply");
  return data;
}

async function seats(request, batch) {
  const response = await request(availabilityURL(batch));
  return readReply(response);
}

async function enrol(request, batch) {
  const response = await request("/api/enrolments/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ batch })
  });
  return readReply(response);
}
```

The handler follows a narrow contract. This exercise expects ordinary JSON for populated successes and permits a 204 for an empty success. An unexpected HTML success page produces a format error. An HTML error page retains its status with a generic message. If a response advertises JSON but contains malformed data, parsing can throw before the status branch runs. Include that case when adapting the handler to an API with inconsistent error bodies.

The header tells the receiving service how the outgoing body is represented. The body itself comes from serialising a JavaScript object. Inspect `JSON.stringify({ batch: "Python & SQL" })` in the console. Its ampersand remains literal within the JSON string. URL parameter encoding and JSON serialisation solve different problems.

## Reproduce success, conflict and lost connectivity

```javascript
async function attempt(request) {
  try {
    const result = await enrol(request, "Python & SQL");
    return result === null ? "Saved" : "Confirmed " + result.reference;
  } catch (error) {
    if (error instanceof RequestProblem && error.status === 409) {
      const fresh = await seats(request, "Python & SQL");
      return "Choose another batch. Remaining: " + fresh.remaining;
    }
    if (error instanceof RequestProblem) {
      return "Request refused: " + error.message;
    }
    return "Confirmation unavailable. Check your registrations.";
  }
}

async function runLab() {
  const service = makeService();
  const before = await seats(service, "Python & SQL");
  console.log("Before", before.remaining);
  console.log(await attempt(service));
  console.log(await attempt(service));
  console.log(await attempt(makeService("empty")));
  console.log(await attempt(makeService("offline")));
}
runLab().catch(error => console.log("Refresh failed", error.message));
```

```text
Before 1
Confirmed REG-17
Choose another batch. Remaining: 0
Saved
Confirmation unavailable. Check your registrations.
```

The first two attempts share one service instance. Its remaining count falls to zero after the first successful request. Creating a fresh service for every attempt would reset the counter and hide the conflict. The empty and offline cases deliberately start separate scenarios.

The follow-up GET in the conflict branch can itself fail. An error raised while executing that catch block travels to the outer caller, which logs the refresh problem here. In a visible interface preserve the known conflict and explain that updated availability could not be loaded. Losing the refresh should never turn a rejected registration into an apparent success.

## Choose recovery according to what is known

A failed read can usually be repeated to obtain fresh information. A lost response to a write leaves an important uncertainty. The service might have committed the registration before the connection disappeared. Repeating the write immediately could create a duplicate if the operation permits it. Show the learner where to check the existing registration before offering another attempt.

For a real form, disable the submit action while a request is pending and restore it in a finally block. This helps prevent accidental double clicks in one page. It cannot coordinate multiple devices. The service must decide whether a second request represents an existing registration or a new one.

**Interview follow-up. Why are there two awaits in many Fetch examples?** The first obtains a response with status and headers. The body may still be arriving. Reading JSON consumes the body asynchronously and parses it. These stages can fail independently. Log the status before parsing when diagnosing a response that reached the browser but could not be displayed.

**How can you tell whether this practice script contacted an API?** Open the Network panel before running the exercise and filter for the availability path. No corresponding HTTP request should appear. The injected function created responses in memory. Testing an actual server connection requires a separate integration test with a configured local endpoint.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Fetch GET and POST Requests** | A 404 appears as success | Check response.ok before reporting success |
| [Promises and Async JavaScript](/notes/python-full-stack/promises-and-async-javascript/) | One rejection blanks every panel | Handle independent panel outcomes separately |
| [npm and Vite Basics](/notes/python-full-stack/npm-and-vite-basics/) | CI uses different packages | Commit the lockfile and install from it |

## Interview question

**Why handle 204 separately?**

A successful empty response has no JSON document to parse.

## Practice exercise

Mock 201, 409 and an offline network. Display different recovery options for conflicts and connectivity.

### Check your solution

The success branch displays the accepted record. A conflict refreshes current capacity. An offline result preserves user input and offers a safe way to check submission status.

## Key takeaways

- Check response.ok before reporting success.
- Fetch resolves to a response whose status and body must be handled separately.

**Next:** [npm and Vite Basics](/notes/python-full-stack/npm-and-vite-basics/).
