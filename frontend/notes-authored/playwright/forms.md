---
title: Test the club registration form
description: Fill a name, select a reading group and check a consent box. Verify the button state before and after consent and confirm the final greeting.
---

Asha types her name and presses Join club. Nothing happens because the agreement box is still empty. Should the button be available at that point? Put the rule into words before writing the test.

## Test the change in state

Our practice form has four controls. The name accepts text. The group offers a fixed set of choices. The agreement is either checked or unchecked. The submit button becomes enabled only after agreement. A separate validation rule checks the name when the form is submitted.

Keep the submit locator in a variable. First ask whether it is disabled. Fill a fictional name, choose Senior by the visible label and call check on the agreement. Check requests a particular state. Clicking a checkbox blindly could clear a box that was already selected.

## Follow the steps

```text
Disabled
  -> name and group
  -> consent
  -> enabled
  -> greeting
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_forms.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_join(club):
    submit = club.get_by_role("button", name="Join club")
    expect(submit).to_be_disabled()
    club.get_by_label("First name").fill("Mira")
    club.get_by_label("Group").select_option(label="Senior")
    club.get_by_label("I agree").check()
    expect(submit).to_be_enabled()
    submit.click()
    expect(club.get_by_text("Welcome Mira / Senior")).to_be_visible()
```

## Expected result

The page greets Mira and shows Senior. Checking both values catches a form that accepts the name but always saves the default group. Our demo displays the result locally and does not create an account.

## What to watch for

If the button starts enabled, the first check should fail. Removing that assertion would hide the problem. If the name is blank the button can still become enabled because name validation happens later. These are two distinct rules worth testing separately.

## Interview check

**Why use a fictional name?**

The test needs a predictable string. A real student's information adds no value and could appear in screenshots or reports shared with classmates.

## Practice at home

Change Senior to Junior and predict the greeting. Check and then uncheck the box to prove the button becomes disabled again. Write a second test that supplies only spaces for the name and checks the message Enter your name. Keep the successful registration example unchanged.

[Playwright guide for this lesson](https://playwright.dev/python/docs/input) · [Next lesson — Wait for a book count without sleeps](/notes/playwright/waiting/)
