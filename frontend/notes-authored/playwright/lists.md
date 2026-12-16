---
title: Pick the right Choose button
description: Resolve duplicate button names by narrowing a locator to one book row. Learn why a test should still choose Ocean after the list order changes.
---

Two books sit on the shelf. Each has a button called Choose. A teacher saying click Choose has left an important question unanswered. Which book does the teacher mean?

## Start wide and narrow down

Playwright expects an action such as a click to have a clear target. When a locator resolves to multiple matching elements for that action, a strictness error tells you the instruction is ambiguous. Counting several matches is fine because counting is meant for a group.

Start with every visible row. Filter that group to rows containing Ocean. Check that exactly one row remains before looking for a button inside that row. The button query begins from the filtered locator, so buttons in other rows do not compete.

## Follow the steps

```text
All rows
  -> row containing Ocean
  -> its Choose button
  -> selection message
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_lists.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_select(club):
    books = club.get_by_role("listitem")
    ocean = books.filter(has_text="Ocean")
    expect(ocean).to_have_count(1)
    ocean.get_by_role("button", name="Choose").click()
    expect(club.get_by_text("Chosen: Ocean")).to_be_visible()
```

## Expected result

After clicking, the practice page says Chosen: Ocean. That final observation matters. A successful click tells us the browser could interact with a button. It gives no guarantee that the application remembered the intended book.

## What to watch for

Choosing the second matching button by position would work with our original ordering. Move Ocean above Space and that approach selects the wrong book. A position is useful when the requirement really is to choose the first item, such as the first result in a ranking.

## Interview check

**What happens if another title is called Ocean Life?**

The text filter may match both titles. The count check then fails. Add a more precise label or a unique identifier before continuing.

## Practice at home

Reverse the two book rows in your own copy of index.html. Predict the selection before running the test. Then temporarily change both titles to Ocean and find which expectation fails first. Restore the original rows and write a one sentence explanation of why that early failure helped.

[Playwright guide for this lesson](https://playwright.dev/python/docs/locators) · [Next lesson — Test the club registration form](/notes/playwright/forms/)
