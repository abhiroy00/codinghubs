---
title: From manual testing to Playwright
description: Learn what a browser test proves by acting out a book search. Turn a classroom observation into a repeatable check with a clear expected result.
---

Your school changes the colour of a button. Yesterday searching for Ocean worked. How can the class check that the new design still lets a reader find that book? Start with two students and two slips of paper labelled Space and Ocean.

## Turn a story into a test

One student plays the reader. The other acts as the browser and hides any slip that does not match the search. Before the reader speaks, a third student writes down which slip should remain. This prediction is the expected result. Compare it with what actually happened.

Teams used to repeat many of these checks by hand after each change. Browser automation lets a program repeat steps consistently. Playwright is a tool for controlling browsers. Python gives us a language for writing the steps. Pytest finds our checks, runs them and reports which ones failed. Humans still decide whether the behaviour is useful.

## Follow the steps

```text
Start with both books
  -> enter Ocean
  -> only Ocean remains
```

## Classroom walkthrough

```text
Start    Space and Ocean on the shelf
Action   Search for Ocean
Expect   Ocean visible, Space hidden
Observe  Ask your partner to show the remaining slip
```

## Expected result

The search box could display Ocean while both books remain visible. Checking the input alone would miss that mistake. Write one observation about what the learner typed and another about which books the learner can now see.

## What to watch for

A regression is a feature that worked before and breaks after a change. Keep a small repeatable example when you fix one. A passing check gives evidence about that example. It cannot tell you whether every possible title works.

## Interview check

**Can a test pass while the website is wrong?**

Yes. Counting one visible book misses a page that always shows Space. Verify the title as well as the number.

## Practice at home

Try the slips with a missing book, a blank query and different capital letters. Agree on the rules before you play. Write the starting state, action, expected result and actual result for every round. Keep this table for the later data-driven lesson.

[Playwright guide for this lesson](https://playwright.dev/python/docs/intro) · [Next lesson — Set up Python and browser labs](/notes/playwright/setup/)
