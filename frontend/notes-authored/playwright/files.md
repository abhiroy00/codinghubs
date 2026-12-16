---
title: Test file selection and downloads
description: Create a temporary reading report, choose it through a file input and inspect a downloaded list. Compare the actual lines with two expected titles.
---

A learner sees a file name beside an upload field and assumes the teacher received the assignment. Did the browser send the file anywhere? In our practice site the control only displays the selected name. This lesson separates that observation from a completed transfer.

## Keep example files temporary

Pytest supplies tmp_path, a folder dedicated to the current test. The slash operator joins that folder with a file name. Write a tiny fictional report there. A text encoding tells Python how to convert characters to bytes and back again. Use UTF-8 for both directions.

Set input files supplies the local report to the file picker. The practice page displays its name. The separate Download list link starts a download. Prepare the listener before clicking, just as we prepared the popup listener earlier. Save the download to a known path while the browser context is still open.

## Follow the steps

```text
Create report
  -> select file
  -> observe name
  -> download list
  -> compare lines
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_files.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


def test_report(club, tmp_path):
    report = tmp_path / "demo.txt"
    report.write_text("Read Space", encoding="utf-8")
    club.get_by_label("Pick a report").set_input_files(report)
    expect(club.get_by_text("demo.txt")).to_be_visible()
    with club.expect_download() as pending:
        club.get_by_role("link", name="Download list").click()
    saved = tmp_path / "list.txt"
    pending.value.save_as(saved)
    assert saved.read_text(encoding="utf-8").splitlines() == ["Space", "Ocean"]
```

## Expected result

The selected report contains Read Space. The downloaded list contains Space on one line and Ocean on the next. They are different files serving different purposes. Splitlines handles the common line endings used by Windows and other systems.

## What to watch for

Checking only that a download starts misses a corrupted or empty file. Checking only its name misses content mistakes too. The final comparison protects both the expected titles and their order. Decide whether order matters before writing such a strict comparison.

## Interview check

**Why avoid a shared downloads directory?**

Two students or parallel tests could overwrite the same file. A separate folder keeps the comparison focused on this run.

## Practice at home

Change the list order in your local copy of reading.txt. Record which part of the test fails. Restore the original order. Explain what additional evidence a real assignment system would need before it could display Submitted successfully to a learner.

[Playwright guide for this lesson](https://playwright.dev/python/docs/downloads) · [Next lesson — Check the response and the screen](/notes/playwright/network/)
