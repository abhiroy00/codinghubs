---
title: Read a Python test function
description: Understand functions, strings, indentation and assertions by writing a tiny search check in Python before opening a browser or using any locators.
---

Suppose a student types ocean in small letters. Should the book called Ocean appear? Decide with the class before coding. Our rule ignores capital letters and spaces at the ends of a query.

## Use ordinary Python first

Create search_demo.py beside the lab files. A string is a piece of text inside quotes. A list groups several items in order. A function gives a sequence of steps a name. Its parameters are the values it expects a caller to supply.

Type the example with four spaces inside the function. The for loop looks at each title in turn. The if statement decides whether to keep it. Append adds a title to the result list. Return ends the function and hands that list back to the person who asked.

## Follow the steps

```text
Input text
  -> trim spaces
  -> compare lowercase words
  -> collect matches
```

## Try it in Python

```python
def search(books, query):
    word = query.strip().lower()
    result = []
    for title in books:
        if word in title.lower():
            result.append(title)
    return result


found = search(["Space", "Ocean"], "  ocean ")
print(found)
assert found == ["Ocean"]
```

## Expected result

Run python search_demo.py. The printed list contains Ocean. The assert statement checks that the whole list matches the prediction. A correct assertion stays quiet. Temporarily change the predicted word to Space and run the file again to see an AssertionError.

## What to watch for

An equals sign assigns a value to a name. Two equals signs compare values. Keep the final return aligned with the for line. If you place it inside the loop, the function can finish after examining only the first book.

## Interview check

**Why keep the original capital letters in the result?**

We use lowercase letters to compare words. Readers should still see the original spelling of the title when the search is finished.

## Practice at home

Try the query an and trace both comparisons on paper. Try a blank string next. Python considers the empty string part of every title. Explain whether showing every book after clearing a search feels right. Add an assertion for a missing title and another for two matching titles.

[Playwright guide for this lesson](https://playwright.dev/python/docs/library) · [Next lesson — Check the page title and heading](/notes/playwright/first/)
