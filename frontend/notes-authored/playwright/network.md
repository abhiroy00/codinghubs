---
title: Check the response and the screen
description: Watch a browser fetch a local JSON file. Check the response status, the value for Space and the sentence the reader eventually sees.
---

A student reports that the library shows zero copies of Space. The stored file contains two. Where did the answer change? We need one observation from the network and another from the screen to narrow down the problem.

## Follow the data

An HTTP request asks a server for something. A response includes a status code and often a body containing the requested data. Our tiny local website serves counts.json. It contains a JSON object mapping book titles to numbers. This exercise uses a static file so the whole class gets predictable answers.

The double star pattern matches the address leading up to counts.json. Register the listener before pressing Check copies. Event value gives the response. Its ok property covers successful HTTP status codes from 200 through 299. Calling json reads and decodes the response body into Python values.

## Follow the steps

```text
Click
  -> request counts.json
  -> read Space value
  -> compare displayed text
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_network.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_counts(club):
    row = club.get_by_role("listitem").filter(has_text="Space")
    row.get_by_role("button").click()
    with club.expect_response("**/counts.json") as event:
        club.get_by_role("button", name="Check copies").click()
    response = event.value
    assert response.ok
    assert response.json()["Space"] == 2
    expect(club.get_by_role("status")).to_have_text("Space: 2 copies")
```

## Expected result

The response should contain the integer two for Space. The visible result should say Space: 2 copies. The first comparison checks data. The second checks that the page chose the right entry and displayed it correctly. Both are necessary for this classroom question.

## What to watch for

A successful status can still contain wrong data. A correct response can still be displayed under the wrong title. If the request never occurs, check that you chose a book first. The practice app can show a reminder without making a request.

## Interview check

**Why does the final check use expect after a response arrived?**

The browser may still be processing the result and updating the document. A retrying assertion gives the screen time to catch up.

## Practice at home

Draw a three column table for status, returned count and displayed count. Create one row where the file is correct but the display is wrong. Create another where the display matches an incorrect file. Explain what evidence you would include in each bug report.

[Playwright guide for this lesson](https://playwright.dev/python/docs/network) · [Next lesson — Simulate an unavailable service](/notes/playwright/mocking/)
