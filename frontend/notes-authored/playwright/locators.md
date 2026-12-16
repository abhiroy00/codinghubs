---
title: Find controls by label and role
description: Use Playwright locators to type into a labelled search box, count visible results and check which book disappears after the reader filters the list.
---

Imagine describing the search box to a friend over a phone call. You could say it sits near the top left. On a phone that position may change. The words Search titles are a much better clue.

## Describe what a reader recognises

A locator is a reusable description of an element. Playwright resolves that description when it needs to act or check something. A label identifies a form control. A role tells us what kind of element it is. A list item is one entry in a list.

The browser builds a representation of the page from HTML. The label surrounding the search input supplies its accessible name. Fill replaces the current value. The search handler hides rows that do not match. The list item role query normally ignores entries hidden from the accessibility tree.

## Follow the steps

```text
Search titles
  -> fill Ocean
  -> visible rows fall from two to one
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_locators.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_locators(club):
    box = club.get_by_label("Search titles")
    box.fill("Ocean")
    expect(box).to_have_value("Ocean")
    expect(club.get_by_role("listitem")).to_have_count(1)
    expect(club.get_by_text("Space", exact=True)).to_be_hidden()
```

## Expected result

The first check confirms the input value. The second checks the number of visible list items. The third asks whether the exact text Space is hidden. Add a positive check for Ocean if you need proof of which title survived.

## What to watch for

A hidden check can also pass when an element is missing completely. It cannot prove that Space was on the original page. To test a transition, check that Space is visible before filling the search box and hidden afterwards.

## Interview check

**Why avoid a long chain of CSS classes here?**

The class might change during a redesign while the label stays the same. A label query also tells the next reader what the field means.

## Practice at home

Filter the list for Space. Then use fill with an empty string to clear the search. Predict the number of visible rows after each step. Ask a classmate to change the colour of the input in their own local copy and explain which checks should remain unchanged.

[Playwright guide for this lesson](https://playwright.dev/python/docs/locators) · [Next lesson — Pick the right Choose button](/notes/playwright/lists/)
