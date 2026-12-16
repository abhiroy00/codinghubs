---
title: Test a narrow screen without a mouse
description: Resize the page to a phone-sized viewport. Navigate from the search field to Choose with Tab and Enter, then check for horizontal overflow.
---

A student uses a small phone. Another uses a keyboard because using a mouse is difficult. Can both students choose a book? A useful first experiment combines a narrow viewport with a keyboard path through the controls.

## Define a visible area

The viewport is the area available for web content. Set it to 360 pixels wide and 740 pixels tall. These are CSS pixels, the units used for layout. Changing them lets the site's responsive rules react to a narrow space. It does not turn a desktop browser into a physical phone.

Focus puts the text cursor in the search field. Keyboard typing sends a sequence of key events. After filtering for Space only one Choose button remains in the visible list. Tab moves focus forward. The focus assertion checks where it landed before Enter activates the control.

## Follow the steps

```text
Search field
  -> type Space
  -> Tab
  -> Choose
  -> Enter
  -> selected book
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_mobile.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_small_screen(club):
    club.set_viewport_size({"width": 360, "height": 740})
    box = club.get_by_label("Search titles")
    box.focus()
    club.keyboard.type("Space")
    club.keyboard.press("Tab")
    choose = club.get_by_role("button", name="Choose")
    expect(choose).to_be_focused()
    club.keyboard.press("Enter")
    expect(club.get_by_text("Chosen: Space")).to_be_visible()
    assert club.evaluate("document.documentElement.scrollWidth <= innerWidth")
```

## Expected result

The selection message should appear without any mouse clicks. The last line asks the browser to compare the document width with the available width. A false result means something extends horizontally beyond the viewport. Inspect the widest control first.

## What to watch for

A page can fit without horizontal scrolling and still have tiny buttons, poor contrast or a confusing focus order. Check these manually. Keyboard behaviour can differ with platform settings. A passing desktop simulation cannot establish that every mobile device works.

## Interview check

**Why check focus before pressing Enter?**

Otherwise a later failure gives little information about which control received the key. The intermediate check makes an unexpected tab order visible.

## Practice at home

Repeat at 320 and 768 pixels wide. Draw the order in which controls receive focus. Look for a visible outline at each step. If you have a real phone, compare the layout and touch targets with the simulated view and record one difference.

[Playwright guide for this lesson](https://playwright.dev/python/docs/emulation) · [Next lesson — Debug a test using Playwright traces](/notes/playwright/debugging/)
