---
title: Run four searches with pytest
description: Turn a classroom table into four independent search tests with pytest parameters. Cover letter case, spaces, missing titles and the empty search field.
---

A classmate copies the same test four times and changes only the search word and expected count. When the label changes next week, how many places must the classmate remember to edit?

## Separate the examples from the steps

A parameter is a named input. Pytest can call one test function repeatedly with different input values. The decorator above the function gives each run a search term and a number. The club fixture still prepares a clean page for each example.

Read the pairs as rows of a table. Lowercase space should find one title. The padded uppercase query tests trimming and case handling together. Moon has no match. Clearing the search should bring both entries back. These are the expectations we agreed on during the paper game.

## Follow the steps

```text
Four input pairs
  -> four separate runs
  -> four reported results
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_cases.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect
import pytest


@pytest.mark.parametrize("term, count", [
    ("space", 1), ("  OCEAN ", 1), ("Moon", 0), ("", 2)
])
def test_filter(club, term, count):
    club.get_by_label("Search titles").fill(term)
    expect(club.get_by_role("listitem")).to_have_count(count)
```

## Expected result

With one browser you should see four passing cases. A failing row is reported separately. Compare the term shown in the failure with the number of rows Playwright actually observed. The other rows can still run and provide useful evidence.

## What to watch for

A count is an incomplete description of a successful search. A broken page could show Ocean whenever one result is expected. To strengthen the table, add the expected title as a third parameter for rows where a single match is expected.

## Interview check

**Why avoid a single loop inside the test?**

An ordinary assertion failure can stop that loop before later examples run. Separate pytest cases make it easier to identify and rerun one failing input.

## Practice at home

Add a query containing the letter c. Both Space and Ocean contain that letter. Predict the result and run it. Add a query containing only spaces and explain why it behaves like a blank field. For each new row describe the rule it protects against future changes.

[Playwright guide for this lesson](https://playwright.dev/python/docs/test-runners) · [Next lesson — Separate two readers with contexts](/notes/playwright/isolation/)
