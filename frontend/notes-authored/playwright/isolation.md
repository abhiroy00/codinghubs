---
title: Separate two readers with contexts
description: Compare reloading a tab with opening an independent browser context. Trace how a selected book survives a reload without leaking into another reader's view.
---

Mira chooses Space. Ravi opens the same site on a shared classroom computer. Should Ravi start with Mira's choice? We can simulate separate browsing environments without buying another device.

## Understand the three layers

A browser runs the engine. A context holds a separate browsing environment with its own state. A page represents a tab or window inside that environment. Pytest provides a fresh context for its ordinary page fixture for each test. Our club fixture visits the local site in that page.

The practice app uses session storage for the selected title. This storage belongs to a particular origin and tab session. Reloading the same tab can preserve it. Another independent context starts without that selection. We will check both observations.

## Follow the steps

```text
Reader A chooses Space
  -> reload A
  -> open reader B
  -> no choice
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_isolation.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_choices(club, browser, club_url):
    row = club.get_by_role("listitem").filter(has_text="Space")
    row.get_by_role("button").click()
    club.reload()
    expect(club.get_by_text("Chosen: Space")).to_be_visible()
    other = browser.new_context()
    try:
        tab = other.new_page()
        tab.goto(club_url)
        expect(tab.get_by_text("No selection")).to_be_visible()
    finally:
        other.close()
```

## Expected result

Expect the first reader to retain Space after the reload. The second reader sees No selection. Club URL comes from our session fixture. Both readers visit exactly the same address. The difference comes from their separate environments.

## What to watch for

The try block contains the steps that could fail. The finally block closes the extra context even if an assertion raises an exception. The plugin owns the original page. We only close the additional context we created ourselves.

## Interview check

**Does a clean context reset a shared database?**

No. Browser storage and server records are separate. A real test that changes shared records needs its own test data and a cleanup plan.

## Practice at home

Choose Ocean in the second context and return to the first page. Check both selections again. Draw a box around each context and one box for the shared local server. Label which box stores the selected book and which box supplies the counts.

[Playwright guide for this lesson](https://playwright.dev/python/docs/browser-contexts) · [Next lesson — Catch a new browser tab](/notes/playwright/tabs/)
