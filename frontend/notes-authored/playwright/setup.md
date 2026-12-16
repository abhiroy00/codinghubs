---
title: Set up Python and browser labs
description: Download the Book Club practice site, install Python Playwright and pytest, then open a real browser to check that your classroom lab works.
---

A student installed the Python package and still saw a message about a missing executable. Think of the package as a remote control. You also need a browser that understands that control.

## Prepare a private practice folder

[Download the Book Club classroom ZIP](/playwright-classroom.zip). Extract it and open the book-club folder containing conftest.py. The site folder contains the practice website. Files starting with test_ are worked answers. Leave them intact and use a separate practice file for your own experiments.

Use Python 3.12. In Windows PowerShell run the commands below one at a time. A virtual environment gives this course its own packages. The first downloads need internet and disk space. After installation our exercises use only the local practice site. No accounts or real learner details are needed.

## Follow the steps

```text
Terminal
  -> Python environment
  -> Playwright
  -> Chromium window
```

## Classroom walkthrough

```text
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe -m pytest -q test_first.py --headed
```

## Expected result

The first command creates the environment. The second reads the pinned package versions from requirements.txt. The third installs Chromium. The final line opens a visible browser briefly. Expect one passing test. The window closes when the test ends.

## What to watch for

On macOS or Linux use python3.12 for the first command and .venv/bin/python for the remaining commands. For every later example use this same environment interpreter wherever a command says python. Installing packages in one environment and running tests in another is a common source of confusing errors.

## Interview check

**How can I explore the page slowly?**

Run the manual server command from START-HERE.txt, visit the local address printed there and stop the server with Ctrl+C afterwards.

## Practice at home

Open the practice site manually. Choose Ocean, check its count and read the rules in a new tab. Compare your observations with the paper game from lesson one. Write down one thing a real browser does that the paper version could not show.

[Playwright guide for this lesson](https://playwright.dev/python/docs/intro) · [Next lesson — Read a Python test function](/notes/playwright/python/)
