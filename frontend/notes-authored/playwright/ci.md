---
title: Run a cross-browser test suite
description: Compare Chromium, Firefox and WebKit results. Plan a repeatable continuous integration job and read a failure matrix without hiding broken behaviour.
---

A test passes on the teacher's laptop and fails in another classroom. Before changing the test, compare what ran. Was the browser the same? Were the same package versions installed? Did both machines start with a fresh copy of the practice site?

## Build a repeatable run

Continuous integration means checking changes automatically when a team combines its work. A runner is a computer that executes those checks. We can practise the same sequence locally without creating an account or paying for a hosted runner.

Start in the extracted folder using the virtual environment from setup. Install the pinned packages, download the three browser engines and ask pytest to repeat each browser test for all three. The final option writes a machine-readable report. On a fresh Linux practice runner the official guide also explains installing required operating system libraries.

## Follow the steps

```text
Clean folder
  -> pinned dependencies
  -> browsers
  -> tests
  -> report
```

## Classroom walkthrough

```text
python -m pip install -r requirements.txt
python -m playwright install chromium firefox webkit
python -m pytest -q --browser chromium --browser firefox --browser webkit --junitxml=report.xml
```

## Expected result

The original pack includes nineteen cases per browser. You should see fifty-seven passes if all three engines are installed and everything behaves as expected. Extra practice files can increase that number. A parameterised test contributes one case for each row of its table.

## What to watch for

WebKit gives useful coverage of a browser engine. It cannot reproduce every feature of a particular phone running Safari. When one engine fails, collect the trace and rerun only that browser and test file. Check whether the difference is expected on that platform.

## Interview check

**Should a team simply retry until the build turns green?**

No. A test that sometimes fails with unchanged inputs needs investigation. Keep the first failure evidence even if a later attempt passes.

## Practice at home

Draw a table with browser names across the top and test names down the side. Mark one imagined failure in Firefox. Write the command to rerun it alone. Explain how a shared missing dependency would produce a different pattern from one failing keyboard assertion.

[Playwright guide for this lesson](https://playwright.dev/python/docs/ci) · [Next lesson — Build a Book Club end-to-end test](/notes/playwright/capstone/)
