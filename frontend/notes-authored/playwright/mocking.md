---
title: Simulate an unavailable service
description: Use a Playwright route to return a local 503 response. Check that a failed request gives the reader a helpful message instead of a false count.
---

The library server is working today. A teacher wants to demonstrate how the page behaves during an outage without taking the service down. We can substitute a response for one request made by our practice tab.

## Change one dependency

A mock is a controlled substitute used during a test. The route below matches requests for the count file. When one occurs, Playwright supplies a response with status 503. That status describes a service that cannot handle the request right now. The local file itself remains unchanged.

Register the route before the action that fetches the data. The lambda receives a route object. Fulfill supplies our response. The app checks whether the response succeeded before trying to read any numbers. On failure it displays a short recovery message.

## Follow the steps

```text
Choose Space
  -> intercepted request
  -> 503
  -> Try again later
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_mocking.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_unavailable(club):
    club.route("**/counts.json", lambda route: route.fulfill(
        status=503, body="Unavailable"
    ))
    row = club.get_by_role("listitem").filter(has_text="Space")
    row.get_by_role("button").click()
    club.get_by_role("button", name="Check copies").click()
    expect(club.get_by_role("status")).to_have_text("Try again later")
```

## Expected result

The reader should see Try again later. The earlier example of Ocean with zero copies was a successful lookup. In this example we have no reliable count at all. Reporting zero would give a student the wrong reason to stop searching.

## What to watch for

Keep the match narrow. Replacing every request could also block the practice website or its embedded tip. A test relying only on mocked data might miss a broken real connection. Keep the previous lesson's unmodified response test as a companion.

## Interview check

**Does this exercise prove the actual server returns 503 during an outage?**

No. It proves how the page reacts to the response we supplied. The real server has its own behaviour and needs separate checks.

## Practice at home

Replace the mock with a successful response containing a JSON object with seven copies of Space. Update the visible expectation. Then run the original unmodified network test again and confirm it still sees two. Explain why the tests can disagree about the number without either test being wrong.

[Playwright guide for this lesson](https://playwright.dev/python/docs/mock) · [Next lesson — Test a narrow screen without a mouse](/notes/playwright/mobile/)
