---
title: Wait for a book count without sleeps
description: Follow a delayed stock check and use Playwright's retrying assertions to wait for the correct result. Distinguish an available button from a finished request.
---

The librarian leaves the desk to count books. A student guesses that three seconds should be enough. What happens when the shelf is farther away or the class computer is busy? We need to recognise the answer when it arrives.

## Wait for the outcome

Before a normal click, Playwright checks conditions such as visibility, stability, receiving pointer events and whether the element is enabled. These checks help the browser deliver the action. The application may still need time to fetch a file and update the screen.

Our stock button changes a status message while the request is in progress. A retrying expectation reads that message again until the expected text appears or the timeout expires. This gives the program a clear condition for moving forward.

## Follow the steps

```text
Choose Ocean
  -> Check copies
  -> Checking
  -> Ocean: 0 copies
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_waiting.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_stock(club):
    row = club.get_by_role("listitem").filter(has_text="Ocean")
    row.get_by_role("button").click()
    club.get_by_role("button", name="Check copies").click()
    expect(club.get_by_role("status")).to_have_text("Ocean: 0 copies")
```

## Expected result

Ocean is a known title with zero available copies. The final text is a successful result. The intermediate Checking message can be so brief that it disappears before a separate assertion sees it. Test the final result unless the loading state itself is the requirement.

## What to watch for

Reading text once and comparing it with an ordinary Python equality check may capture the intermediate state. A fixed sleep can waste time on fast machines and still be too short on slow ones. A longer timeout also cannot repair a misspelled expected title.

## Interview check

**When should the test time out?**

When the expected status never appears within the allowed period. Inspect the last observed message before adjusting the time limit.

## Practice at home

Run the exercise with Space and predict its count. Then temporarily change the expected value to nine. Read the last actual message in the failure report. Classify the problem as a wrong prediction, a missing control or an unfinished request. Restore the correct value and rerun.

[Playwright guide for this lesson](https://playwright.dev/python/docs/actionability) · [Next lesson — Run four searches with pytest](/notes/playwright/cases/)
