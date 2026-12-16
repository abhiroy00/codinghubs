---
title: Check the page title and heading
description: Write a complete pytest function with the Book Club fixture. Compare the title in the browser tab with the heading inside the actual document.
---

A reader opens two tabs. One tab says Book Club and the other says Club rules. The title helps them choose a tab. The large heading on the page helps them confirm where they landed. Test both clues.

## Meet the club fixture

A fixture is a helper that prepares something for a test. Pytest sees the parameter club and finds a matching helper in conftest.py. That helper starts our local site if needed, opens its address in the page provided by Playwright and returns the page.

Read the import first. Expect starts a check. The test name begins with test_ so pytest can find it. The first expectation checks the document title. The next line describes a heading with level one. The final line checks its text. The vertical bar in the title is an ordinary character inside the string.

## Follow the steps

```text
Pytest
  -> club fixture
  -> open page
  -> compare two labels
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_first.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_first(club):
    expect(club).to_have_title("Book Club | Practice")
    heading = club.get_by_role("heading", level=1)
    expect(heading).to_have_text("Book Club")
```

## Expected result

One passing result means both checks completed. The heading does not include the extra word Practice. A learner can verify this by opening the page and comparing the browser tab with the text above the search area.

## What to watch for

If pytest says fixture club not found, check that the test lives next to conftest.py. If it reports a title mismatch, read the received title. These failures occur at different stages and need different fixes.

## Interview check

**Could the heading pass while the tab title fails?**

Yes. The title belongs to the document head. The heading is a visible element in the body. Either one can change independently.

## Practice at home

Make a copy of the test and deliberately predict the wrong heading. Identify the expected and received lines in the report. Restore the original prediction. Now explain the difference between failing to find the heading and finding a heading with different words.

[Playwright guide for this lesson](https://playwright.dev/python/docs/writing-tests) · [Next lesson — Find controls by label and role](/notes/playwright/locators/)
