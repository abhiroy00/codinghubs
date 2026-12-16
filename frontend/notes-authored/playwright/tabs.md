---
title: Catch a new browser tab
description: Open the club rules in a second tab, capture the new page before it can be missed and confirm that the original search screen still works.
---

A learner wants to read the lending policy without losing a search. Our rules link opens a new tab. A test continues talking to its original page unless we give it a reference to the new one.

## Listen before you click

A browser event is a signal that something happened. A popup event tells us that an action opened another page. Imagine trying to photograph a runner crossing the finish line. Start watching before the runner arrives. Otherwise you might be ready only after the moment has passed.

The with block prepares a listener for a new page opened by the club tab. The indented click triggers that event. After the block finishes, opened.value gives us the new Page object. Keep the name rules separate from club so every instruction has a clear destination.

## Follow the steps

```text
Original tab
  -> arm listener
  -> click rules
  -> check new page
  -> return
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_tabs.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_rules(club):
    with club.expect_popup() as opened:
        club.get_by_role("link", name="Read rules").click()
    rules = opened.value
    expect(rules).to_have_title("Club rules")
    expect(rules.get_by_text("Return books in seven days.")).to_be_visible()
    rules.close()
    expect(club.get_by_label("Search titles")).to_be_visible()
```

## Expected result

The second tab has the title Club rules. Its content tells learners to return books in seven days. Closing that page leaves the original search box visible. The check on the original tab helps us catch a link that unexpectedly replaced the page.

## What to watch for

Avoid assuming that the last item in a global list of tabs always belongs to your click. Another tab could open around the same time. The popup listener ties the event to the page that initiated this particular action.

## Interview check

**Would this work for a link that opens in the same tab?**

No popup event would arrive. Check the original page for its new address or heading instead. The expected behaviour decides the test.

## Practice at home

Fill the search box before opening the rules. After closing the new tab, check the original input value. Change the rules link in a practice copy to open in the same tab and predict where the original test stops. Restore the link afterwards.

[Playwright guide for this lesson](https://playwright.dev/python/docs/pages) · [Next lesson — Test an iframe and a confirmation](/notes/playwright/frames/)
