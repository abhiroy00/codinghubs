---
title: Build a Book Club end-to-end test
description: Combine search, selection, stock and registration in one learner journey. Present the result and explain what your automated checks can actually prove.
---

A teacher wants a simple release check before showing the club website to a new class. Asha must find Space, check the number of copies and join the default reading group. What evidence would make you confident enough to start the lesson?

## Choose a small critical journey

An end-to-end test follows a user goal across several parts of an application. Here the search box controls a list, the selected title determines a network request and the form supplies a greeting. We keep the important intermediate observation so a stock error cannot hide behind a successful registration.

Start from the clean club fixture. Filtering by Space leaves one visible Choose button. Ask for the count before entering the fictional name. The form starts with Junior selected. Leaving that setting untouched deliberately tests the default. Consent is required before the final click.

## Follow the steps

```text
Find Space
  -> choose
  -> two copies
  -> join
  -> Junior greeting
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_capstone.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_club_journey(club):
    club.get_by_label("Search titles").fill("Space")
    club.get_by_role("button", name="Choose").click()
    club.get_by_role("button", name="Check copies").click()
    expect(club.get_by_role("status")).to_have_text("Space: 2 copies")
    club.get_by_label("First name").fill("Asha")
    club.get_by_label("I agree").check()
    club.get_by_role("button", name="Join club").click()
    expect(club.get_by_text("Welcome Asha / Junior")).to_be_visible()
```

## Expected result

The status should say Space: 2 copies. The greeting should include both Asha and Junior. If the first check fails, run the focused network test. If only the greeting fails, compare the focused form test with this one and inspect the default group.

## What to watch for

A successful journey does not reserve a copy or create a permanent membership. The practice application has neither feature. Report exactly what the screen and network evidence support. Keep small tests for incorrect names, cancelled actions and unavailable responses alongside this longer journey.

## Interview check

**How would you explain your test strategy in an interview?**

Show one realistic journey, then demonstrate how focused checks isolate failures. Explain fixture isolation, locator choices, waiting for observable results and your evidence from three engines.

## Practice at home

Present a five minute demo. Run this journey, show the mocked outage and explain one trace. Give yourself one point each for a clear prediction, independent setup, meaningful assertions, a reproducible failure and an honest description of the limits.

[Playwright guide for this lesson](https://playwright.dev/python/docs/test-assertions)
