---
title: Test an iframe and a confirmation
description: Locate a button inside an embedded document and dismiss a browser confirmation. Prove that cancelling a reset preserves the selected book.
---

The reading tip looks like another part of the page. Yet its button lives in a small document inside the main document. The Clear choice question looks like a small window but is a native browser dialog. These two controls need different approaches.

## Identify the owner of a control

An iframe embeds another document in a page. The main page owns the frame element. The document inside owns its button. A frame locator first selects the frame by its title and then lets you look for the control inside it.

A confirmation is a browser event. When you register a dialog listener, that listener must accept or dismiss the dialog so the page can continue. We listen once because only the next confirmation belongs to this example. The short lambda is a function that takes the dialog and dismisses it.

## Follow the steps

```text
Reading tip frame
  -> Show tip
  -> main page
  -> Clear choice
  -> cancel
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_frames.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_tip_and_cancel(club):
    frame = club.frame_locator('iframe[title="Reading tip"]')
    frame.get_by_role("button", name="Show tip").click()
    expect(frame.get_by_role("button")).to_have_text("Read daily")
    row = club.get_by_role("listitem").filter(has_text="Space")
    row.get_by_role("button").click()
    club.once("dialog", lambda dialog: dialog.dismiss())
    club.get_by_role("button", name="Clear choice").click()
    expect(club.get_by_text("Chosen: Space")).to_be_visible()
```

## Expected result

The embedded button changes its text to Read daily. Back on the main page we choose Space. Dismissing the confirmation acts like pressing Cancel. The final check proves the selection survived. You can practise the same steps manually before running the file.

## What to watch for

If you look for Show tip on the main page alone, the search misses the child document. If your dialog callback only prints a message, the browser can remain blocked waiting for a decision. Identify which step stopped first.

## Interview check

**Why is the clear button outside the frame locator?**

The button belongs to the main document. Changing where we search for the tip should have no effect on where we search for other controls.

## Practice at home

Write a second test that accepts the confirmation. Predict the final wording and check No selection. Compare the two outcomes in a table. Add one more check for the dialog message so a different confirmation cannot silently stand in for the expected one.

[Playwright guide for this lesson](https://playwright.dev/python/docs/frames) · [Next lesson — Test file selection and downloads](/notes/playwright/files/)
