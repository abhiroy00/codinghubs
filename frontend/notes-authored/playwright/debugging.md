---
title: Debug a test using Playwright traces
description: Capture a screenshot of a blank-name validation error and inspect a trace. Follow the browser actions to find the first difference from your prediction.
---

A test report says a greeting never appeared. Did the student forget to enter a name, overlook the agreement or find a real application error? Collect evidence that lets someone else follow the same steps.

## Make a small failure easy to study

The supplied example intentionally leaves the name empty. It should pass because the expected result is an instruction to enter a name. The screenshot captures the full page just after submission. The temporary folder belongs to this test. The final expectation checks the message itself.

To record the sequence, run python -m pytest test_debugging.py --tracing on from the extracted lab folder. Look inside test-results for trace.zip. Run python -m playwright show-trace followed by the actual path to that ZIP. A trace viewer opens so you can select each recorded action.

## Follow the steps

```text
Check consent
  -> submit blank form
  -> capture page
  -> verify reminder
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_debugging.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_missing_name(club, tmp_path):
    club.get_by_label("I agree").check()
    club.get_by_role("button", name="Join club").click()
    club.screenshot(path=tmp_path / "blank.png", full_page=True)
    expect(club.get_by_text("Enter your name")).to_be_visible()
```

## Expected result

Expect a passing result and a reminder under the form. In the trace, inspect the screen before and after pressing Join club. Look for the empty input and the changed message. A screenshot preserves one moment. A trace helps reconstruct how you reached it.

## What to watch for

Now change the expected reminder in a practice copy to Welcome. Run again. The failure report shows what Playwright tried to find. Compare that prediction with the screenshot before blaming the application. Always restore the correct expectation when the experiment ends.

## Interview check

**Should every passing run keep a full trace?**

Traces take storage and may include visible data. For a larger practice suite use --tracing retain-on-failure and keep only the evidence you need.

## Practice at home

Prepare a bug report with a short title, exact commands, starting inputs, expected behaviour and actual behaviour. Ask a classmate to repeat it without extra explanation. Use only the fictional lab records in screenshots or shared reports.

[Playwright guide for this lesson](https://playwright.dev/python/docs/trace-viewer) · [Next lesson — Organise actions with a page object](/notes/playwright/objects/)
