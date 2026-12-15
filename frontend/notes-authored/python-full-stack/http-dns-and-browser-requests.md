---
title: HTTP, DNS and Browser Requests
description: Trace a browser request from DNS and HTTPS to page rendering. Read HTTP status codes, redirects, cache responses and timing data in a local course-page lab.
---
## The idea in one sentence

**DNS resolves a hostname and HTTP carries requests and responses between client and server.**

## A practical example

A learner opens a course link but sees a missing page.

**Study focus** — How the web works: HTTP, browsers, DNS, request-response cycle

Use a practice page and the browser developer tools.

```text
GET /courses/python/ HTTP/1.1
Host: school.example

HTTP/1.1 404 Not Found
```

## How it works

The browser reached an HTTP responder. Check the requested path and routing before changing DNS. HTTPS adds a TLS connection before exchanging HTTP messages.

### A closer look

Follow a redirect as two exchanges. The first response supplies a Location header and the browser requests that destination separately. A cached document may instead be revalidated and receive 304, allowing reuse of the stored body. In the Network panel compare status, transferred bytes and response headers. A matching URL alone cannot tell you whether a fresh body crossed the network.

## Break an address into its working parts

A learner shares a link to the evening Python batch. Opening that link should take a friend to the same list and scroll to the section describing class timings. Before any content appears, the browser has to interpret several different pieces of information.

```text
https://learn.example:443/courses/python/?batch=evening#timings
```

| Part | Value | How it affects the visit |
| --- | --- | --- |
| Scheme | https | Selects the secure transport expected by the client |
| Host | learn.example | Supplies the name used for resolving an address |
| Port | 443 | Selects the usual HTTPS service endpoint |
| Path | /courses/python/ | Identifies the requested resource on that host |
| Query | batch=evening | Passes a selection to the receiving application |
| Fragment | timings | Identifies a location within the loaded document |

The browser does not send the fragment as part of the ordinary HTTP request. The server can therefore receive the same path and query for two links that jump to different headings. A client-side script can read the fragment and decide how to display content, but the backend cannot rely on receiving it through the request target.

Consider what happens if a learner changes only the query to batch=morning. A traditional server-rendered page may receive another document request. A client application could instead update its URL and request only the new timetable data. A changed address in the browser history gives you a clue about the user's location. The Network panel tells you what actually crossed the network.

## Find the service behind a domain name

A browser needs an address for a new connection to a named service. Previously resolved answers may be available in browser, operating system or resolver caches. If a suitable record is unavailable, a recursive DNS resolver can ask the relevant name servers for the information needed to find the authoritative answer.

An A record supplies an IPv4 address and an AAAA record supplies an IPv6 address. A CNAME can direct resolution through another hostname. Several clients requesting the same hostname may receive different appropriate addresses because a service distributes traffic geographically or balances it across infrastructure.

A useful mental boundary is that ordinary DNS resolution handles the hostname. It does not select the Python course, the evening batch or the heading. When every page on a domain fails with a resolution error, inspect the hostname and connectivity. When a single course URL returns an HTTP 404 but other pages work, start with routing and the existence of that course.

## Follow a cold visit to an HTTPS page

Assume an empty cache, no reusable connection and a conventional HTTP/2 visit over TCP. Real browsers can reuse existing connections or select another transport such as HTTP/3. The sequence below is a learning model for one common path.

```text
Browser             Resolver           Web service
   |--- host name ----->|
   |<-- address --------|
   |--------- connection setup ------------>|
   |<-------- TLS negotiation ------------->|
   |--------- GET course document --------->|
   |<-------- status, headers, HTML --------|
   |--------- stylesheet and image -------->|
   |<-------- separate responses -----------|
```

The secure connection establishes a protected channel and lets the browser verify the server's identity for the requested hostname. The browser can then exchange application messages. A proxy, CDN or load balancer may answer a request itself or forward it to another service. Receiving a response does not prove that a particular Django view executed. The response could have come from a cache.

## Read one exchange in detail

The following example uses an HTTP/1.1 text representation so the fields are easy to inspect. Other HTTP versions encode messages differently while preserving familiar method and status semantics.

```text
GET /courses/python/?batch=evening HTTP/1.1
Host: learn.example
Accept: text/html
Accept-Language: en-IN
```

The method describes the requested operation. GET retrieves a representation and should be safe to repeat without creating another enrolment. The Host header identifies the intended host. Accept describes the types of representation the browser can consume. A server may use the language preference to select an available translation.

```text
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Cache-Control: max-age=60
ETag: "evening-v4"

<h1>Evening Python</h1>
<img src="/notes-covers/python-full-stack.webp" alt="Python Full Stack notebook cover">
```

The blank line separates the message headers from the example body. Content-Type tells the browser how to interpret the returned bytes. The image tag contains a reference, so the browser needs a separate source of image data. It may issue an additional request or reuse a suitable cached response.

## Understand what a status code can establish

| Status | Example from the course page | Useful next observation |
| --- | --- | --- |
| 200 | The document was returned | Inspect its content type and body |
| 301 | An older address was moved permanently | Follow the Location header |
| 304 | A stored representation was revalidated | Identify the earlier cached response |
| 404 | A course or asset was unavailable at the path | Compare the requested and intended path |
| 500 | The server encountered an internal failure | Correlate the request with application logs |
| 503 | A service is temporarily unavailable | Check service readiness and retry guidance |

Imagine a document with status 200, a stylesheet with status 200 and a schedule API with status 500. The heading and colours can appear correctly while the schedule remains empty. Treat each response as evidence about one request. The status of the outer document cannot summarise every resource the page subsequently needs.

## See why a second visit can be faster

A fresh cached response may be reused without contacting the server. After it becomes stale the browser can ask whether its saved representation still matches the server's version. A request carrying `If-None-Match: "evening-v4"` gives the server a previous validator to compare. If it still matches, an appropriate 304 response lets the browser reuse the stored body. A changed representation can arrive with a new body and validator.

A user-specific dashboard requires a different caching policy from a public logo. Do not generalise a public asset's lifetime to private student data. In a practice trace record whether the response came from a local cache, was revalidated or transferred a new body. These outcomes can look identical to a learner even though they have different timing and network costs.

## Local lab with a deliberately missing illustration

Create a new practice directory containing only the following index.html. The missing image is intentional. Start a local server inside that directory with `python -m http.server 8000 --bind 127.0.0.1`. Visit the loopback address on port 8000. This local HTTP exercise demonstrates requests and rendering without attempting to reproduce a public TLS connection.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Evening Python lab</title>
</head>
<body>
  <h1>Evening Python</h1>
  <a href="#timings">Jump to timings</a>
  <img src="missing-lab.webp" alt="Classroom illustration">
  <h2 id="timings">Timings</h2>
  <p>Practice class at 6 pm</p>
</body>
</html>
```

Open the Network panel before reloading. Filter for the document and image. Select the image request and read its full URL. The document should return successfully while the absent image produces 404. Click the timings link and observe that navigation within the already loaded document does not normally require another complete HTML response.

Create a local image named missing-lab.webp or replace the reference with the name of an existing practice image. Reload and compare the image status and content type. Stop the local server when you finish. Keep unrelated documents outside the served directory.

## Interview walkthrough with timing evidence

Suppose connection setup takes 80 milliseconds, the wait for the first response byte takes another 400 milliseconds and the remaining transfer takes 20 milliseconds. These three consecutive phases account for 500 milliseconds. Reducing the final transfer by half saves only ten milliseconds in this simplified example. Investigating the wait could produce a larger improvement, but the wait contains network and server work. Additional server timings are needed before blaming a database query.

A browser can download several resources concurrently. Adding their individual durations often overestimates the time until the page becomes usable. Draw a timeline showing which requests depend on another request and which can overlap. A stylesheet requested immediately and an API call started after JavaScript executes affect different parts of the experience.

**Explain your diagnosis aloud.** Start with what the learner sees, identify the request that supplies the missing information, read its status and body, then state which observation would distinguish your two most likely explanations. That approach is more useful than trying several unrelated changes and hoping the next reload looks different.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **HTTP, DNS and Browser Requests** | The shell loads without results | Inspect the API request separately from the document |
| [HTML Links, Tables and Forms](/notes/python-full-stack/html-links-tables-and-forms/) | A field disappears from the request | Inspect the name and disabled properties |
| [HTML Document Structure](/notes/python-full-stack/html-document-structure/) | The page looks tiny on phones | Check the viewport declaration and fixed-width elements |

## Interview question

**Does 200 prove the page works?**

Separate CSS, script and API requests can still fail.

## Practice exercise

Draw the sequence for a missing image on a successful page and identify both status codes.

### Check your solution

The HTML document may return 200 and the image 404. Mark the second URL separately so the investigation starts with the image path and any redirect.

## Key takeaways

- Inspect the API request separately from the document.
- DNS resolves a hostname and HTTP carries requests and responses between client and server.

**Next:** [HTML Document Structure](/notes/python-full-stack/html-document-structure/).
