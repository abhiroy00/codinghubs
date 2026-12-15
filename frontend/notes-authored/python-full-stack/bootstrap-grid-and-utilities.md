---
title: Bootstrap Grid and Utilities
description: Build a Bootstrap 5 workshop timetable with responsive columns, gutters and aligned actions. Test the layout at 768px and 992px and fix common grid mistakes.
---
## The idea in one sentence

**Bootstrap combines responsive column classes with reusable components and single-purpose utilities.**

## A practical example

A workshop page needs one card per row on phones and two on wider screens.

**Study focus** — Bootstrap 5: grid system, components, utilities

Use a practice page and the browser developer tools.

```html
<div class="container"><div class="row g-3">
<div class="col-12 col-md-6"><article class="card p-3">SQL</article></div>
<div class="col-12 col-md-6"><article class="card p-3">Python</article></div>
</div></div>
```

## How it works

With Bootstrap 5 CSS loaded each column initially uses all twelve units. At md each uses six. The row controls gutters and padding belongs to each card.

### A closer look

A component such as a collapse panel may depend on Bootstrap JavaScript even though its appearance is entirely CSS. Verify that the toggle references a unique panel ID and reports its expanded state. Loading a second copy of the bundle can register behaviour twice. Start with static cards and add an interactive component only when it improves the task.

## Turn a workshop schedule into a layout specification

A training centre runs three Saturday workshops. Students compare the start time, the prerequisites and the preparation required for each one. The SQL session needs a longer explanation because students should bring a prepared dataset. The other two descriptions are short. The design should accommodate those differences without making students hunt for the preparation link in each card.

Write down three observable requirements before selecting classes.

1. When the viewport is narrow, every description should have the whole available line width. Reading order should follow the start times.
2. At medium widths, two workshops should sit beside each other. The third should begin a new line at the same left edge as the first.
3. At larger widths, all three workshops should share one row. Preparation links in that row should align even when descriptions wrap differently.

These requirements involve two distinct layout problems. Columns determine the relationship between workshops. The arrangement inside each card determines where the link appears. Changing a column width to correct the position of a link couples the two problems and makes later edits difficult.

## Prepare a local Bootstrap exercise

The practice archive includes the compiled stylesheet from Bootstrap 5.3.3 in `dist/css/bootstrap.min.css`. Keep the folder beside the HTML file when extracting the archive. If you are building the example independently, copy the equivalent file from the Bootstrap package into that relative location. The grid, cards and spacing utilities in this lab work through CSS alone.

Start with this complete page. The preparation links lead to real sections further down the same document, so you can test navigation offline.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Saturday workshop timetable</title>
  <link rel="stylesheet" href="dist/css/bootstrap.min.css">
</head>
<body>
  <main class="container py-4">
    <h1 class="mb-4">Saturday workshops</h1>
    <div class="row g-3">
      <div class="col-12 col-md-6 col-lg-4">
        <article class="card h-100">
          <div class="card-body d-flex flex-column">
            <h2 class="h4">09:00 · Python</h2>
            <p>Practise reading a text file.</p>
            <a class="btn btn-outline-primary mt-auto"
               href="#python">Prepare for Python</a>
          </div>
        </article>
      </div>
      <div class="col-12 col-md-6 col-lg-4">
        <article class="card h-100">
          <div class="card-body d-flex flex-column">
            <h2 class="h4">11:00 · SQL</h2>
            <p>Bring a sample order history with customer IDs,
              order dates and totals. We will compare a grouped
              report with the individual rows that produced it.</p>
            <a class="btn btn-outline-primary mt-auto"
               href="#sql">Prepare for SQL</a>
          </div>
        </article>
      </div>
      <div class="col-12 col-md-6 col-lg-4">
        <article class="card h-100">
          <div class="card-body d-flex flex-column">
            <h2 class="h4">14:00 · CSS</h2>
            <p>Inspect a responsive layout.</p>
            <a class="btn btn-outline-primary mt-auto"
               href="#css">Prepare for CSS</a>
          </div>
        </article>
      </div>
    </div>
    <section class="mt-5">
      <h2>Preparation checklist</h2>
      <h3 id="python">Python materials</h3>
      <p>Create a file with three lines of text.</p>
      <h3 id="sql">SQL materials</h3>
      <p>Make five fictional orders for two customers.</p>
      <h3 id="css">CSS materials</h3>
      <p>Bring this HTML page and its stylesheet.</p>
    </section>
  </main>
</body>
</html>
```

Open the page and inspect the first workshop heading. The element is an `h2` because it sits under the page title. The `h4` class gives it a smaller visual size. This distinction lets you adjust the typography while preserving the heading hierarchy used to navigate the page.

## Predict the active column rules

The default Bootstrap grid divides a row into twelve conceptual units. A six-unit column uses half the row width. A four-unit column uses one third. The browser lays out the columns as wrapping flex items. Once the next column cannot fit in the remaining space, it begins another line.

Read the three classes on the first wrapper as a sequence of increasingly wide conditions. The base width is twelve units. The medium rule supplies six units from 768 CSS pixels upwards. The large rule supplies four from 992 CSS pixels upwards. These values refer to the default compiled file used in this lab. A project that customises the source variables can produce a different stylesheet.

| Viewport width | Winning class | Units per workshop | Workshops by line |
| --- | --- | --- | --- |
| 375px | col-12 | 12 | 1, 1, 1 |
| 767px | col-12 | 12 | 1, 1, 1 |
| 768px | col-md-6 | 6 | 2, 1 |
| 991px | col-md-6 | 6 | 2, 1 |
| 992px | col-lg-4 | 4 | 3 |
| 1200px | col-lg-4 | 4 | 3 |

At 992 pixels both conditional widths match. The large rule occurs later in the compiled CSS and wins at equal specificity. Reversing the words in the HTML class attribute cannot reverse that stylesheet order. Try the change on just one wrapper and compare its computed width with its neighbours.

The container has its own width rules. It centres the content and limits its width at selected breakpoints. A column fraction is calculated from the row, so multiplying the viewport width by one third will usually give a misleading card measurement. Inspect the row first and compare its bounding rectangle with the column wrapper.

## Measure gutters separately from card padding

Select the row and temporarily change `g-3` to `g-0`. Adjacent card borders should meet. The text still has breathing room inside each card because the card body supplies its own padding. Restore the gutter and change the first card body to include `p-0`. The text now moves towards the border while the neighbouring card stays in place.

Horizontal gutters use padding on the column wrappers. The row compensates at the outer edges with negative margins. Putting the card border directly on the wrapper can make two visually adjacent panels look joined because the padding now sits inside the border. Keeping a separate article inside each wrapper makes the division visible.

Use the following console check at a width of 1024 pixels. Each entry records geometry in CSS pixels.

```javascript
const workshops = [...document.querySelectorAll(".row > div")];
console.table(workshops.map(column => {
  const card = column.querySelector("article");
  const link = card.querySelector("a");
  return {
    column: column.getBoundingClientRect().width,
    card: card.getBoundingClientRect().width,
    rowTop: column.getBoundingClientRect().top,
    actionBottom: link.getBoundingClientRect().bottom
  };
}));
```

With the default 16-pixel root size, the difference between the column and card widths should be about 16 pixels for this gutter setting. The three row tops should match. Compare the action bottoms to check the third design requirement independently of the wording in each description.

## Why the links line up

Within a flex line the column wrappers stretch to the height needed by the tallest workshop. The `h-100` utility lets each article occupy its wrapper's height. Inside the article the card body grows, and `d-flex flex-column` arranges its children vertically. The link's automatic top margin absorbs unused vertical space above it.

Remove `mt-auto` from the Python link. Its bottom edge moves up towards the paragraph. Restore the class and remove `h-100` from the article. Even an automatic margin cannot use space that lies outside the article. This experiment helps isolate whether a spacing error begins inside a component or in its parent.

Now add two sentences to the CSS description. The tallest card may change. A fixed pixel height chosen for the original SQL paragraph could clip the new text. The flexible arrangement lets content determine the required height on each line. On a phone each card occupies a separate line, so a short description need not inherit the height of a longer description below it.

## Extend the schedule without repeating widths

For a list generated from data, consider moving the repeated column policy onto the parent. Try this abbreviated structure with the original articles inside the wrappers.

```html
<div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-3">
  <div class="col">Python</div>
  <div class="col">SQL</div>
  <div class="col">CSS</div>
  <div class="col">Django</div>
</div>
```

The number after `row-cols` describes how many peers should fit on a line. The earlier number after `col-lg` described how many of the twelve units one item should occupy. For three equal workshops the two expressions use different numbers. At the large breakpoint the fourth workshop starts a second line and keeps the width of its peers.

**Interview follow-up. How would you give one featured workshop twice the normal width?** Choose individual widths for the exceptional layout. At the large breakpoint an eight-unit featured workshop followed by a four-unit companion fills one row. Check the source order and the intermediate width before accepting the change. A prominently styled late session should still be easy to find when a keyboard user follows the timetable in chronological order.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Bootstrap Grid and Utilities** | Columns ignore the expected breakpoint | Verify loaded CSS and the surrounding row |
| [CSS Variables and Motion](/notes/python-full-stack/css-variables-and-motion/) | Feedback vanishes without motion | Retain an explicit status label after transitions |
| [JavaScript Bindings and Arrows](/notes/python-full-stack/javascript-bindings-and-arrows/) | Callbacks share the last index | Use a block-scoped iteration variable |

## Interview question

**Why keep columns inside rows?**

The grid coordinates column padding with row gutters and container spacing.

## Practice exercise

Add a third card and use four units per column at lg. Check wrapping at the middle breakpoint.

### Check your solution

The middle width should show two cards followed by one wrapped card. At the larger breakpoint all three cards can occupy four units apiece on one row.

## Key takeaways

- Verify loaded CSS and the surrounding row.
- Bootstrap combines responsive column classes with reusable components and single-purpose utilities.

**Next:** [JavaScript Bindings and Arrows](/notes/python-full-stack/javascript-bindings-and-arrows/).
