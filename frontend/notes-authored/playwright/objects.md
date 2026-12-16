---
title: Organise actions with a page object
description: Move repeated book-selection steps into a small Python class. Keep expected results visible in each test and learn when an abstraction is useful.
---

Six tests use the words Check copies. The designer changes the button to Check stock. Updating six copies is tedious. Which parts of the test describe the page and which parts describe the rule a learner cares about?

## Group related interactions

A class is a blueprint for objects. Our Catalogue object holds a reference to the current browser page. Python calls the special init method when the object is created. Self means this particular object. Saving the status locator once gives each test an easy way to read the answer.

The check method receives a title. It narrows the list to that book, chooses the row and presses the stock button. The test below creates a Catalogue from the club fixture, asks about Ocean and supplies its own expected text. The method handles how to ask. The test defines the correct answer.

## Follow the steps

```text
Test
  -> Catalogue.check
  -> browser actions
  -> status
  -> assertion
```

## Try it in Python

From the [extracted classroom pack](/playwright-classroom.zip), run `python -m pytest -q test_objects.py` using your [lab environment](/notes/playwright/setup/).

```python
from playwright.sync_api import expect


class Catalogue:
    def __init__(self, page):
        self.page = page
        self.status = page.get_by_role("status")

    def check(self, title):
        row = self.page.get_by_role("listitem").filter(has_text=title)
        row.get_by_role("button", name="Choose").click()
        self.page.get_by_role("button", name="Check copies").click()


def test_catalogue(club):
    shelf = Catalogue(club)
    shelf.check("Ocean")
    expect(shelf.status).to_have_text("Ocean: 0 copies")
```

## Expected result

Expect one passing result for Ocean. To check Space, reuse the same method with a different title and change the predicted count. Read the two tests aloud. They should tell a clear story even to someone who has never opened the HTML file.

## What to watch for

Avoid one giant class for the entire site. The registration form has different rules and can eventually have its own helper. Extract repeated steps when they have a clear purpose. A helper that simply renames every individual click can make a beginner's test harder to follow.

## Interview check

**Why keep the count outside the helper?**

Different tests can supply different data. A fixed answer inside the method would make it difficult to reuse the interaction for a mocked response.

## Practice at home

Create a small Registration class with a join method accepting a name and group. Write one test for a successful greeting and another for an empty name. Decide which actions belong in the method and which observations should remain in the test.

[Playwright guide for this lesson](https://playwright.dev/python/docs/pom) · [Next lesson — Run a cross-browser test suite](/notes/playwright/ci/)
