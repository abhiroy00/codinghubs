---
title: CSS Grid and Responsive Tracks
description: Build a responsive CSS Grid course catalogue with minmax and repeat. Calculate column widths, compare auto-fit with auto-fill and debug overflow in Chrome.
---
## The idea in one sentence

**Grid positions content across rows and columns using explicit or automatically created tracks.**

## A practical example

A catalogue should gain columns only when another readable card fits.

**Study focus** — CSS Grid layout: grid-template, areas, auto-fill/fit

Use a practice page and the browser developer tools.

```css
.catalogue {
 display: grid;
 gap: 16px;
 grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
}
```

## How it works

At 752 pixels three minimum-width tracks and two gaps fit exactly. At 751 only two fit. The inner minimum protects narrow screens.

### A closer look

Place navigation, results and filters in meaningful source order before assigning named areas. Grid can move an item visually without changing keyboard traversal. A filter that appears on the left but receives focus after dozens of cards can confuse a keyboard user. Resize the viewport and tab through the result, comparing the visible route with the reading order.

## Build a catalogue that responds to its container

Imagine a course search page with four results. Each result needs a heading, a description and a link. Students can open a filter panel alongside the results. On a laptop the open panel may take away enough room to lose a column, even though the browser window stays exactly the same size. The size that matters here is the space available inside the catalogue.

Start with the CSS at the top of this lesson. Add the following HTML to the body of a practice document. These links point to lessons on the Coding Hub site. For a local experiment you can inspect the layout without following them.

```html
<section aria-labelledby="results-title">
  <h2 id="results-title">Layout practice</h2>
  <div class="catalogue">
    <article>
      <h3>Box model</h3>
      <p>Measure a card with padding and borders.</p>
      <a href="/notes/python-full-stack/css-box-model/">Measure boxes</a>
    </article>
    <article>
      <h3>Flexbox</h3>
      <p>Align the title, duration and bookmark action in a toolbar.</p>
      <a href="/notes/python-full-stack/flexbox-alignment/">Build a toolbar</a>
    </article>
    <article>
      <h3>Grid</h3>
      <p>Predict a change in column count.</p>
      <a href="/notes/python-full-stack/css-grid-and-responsive-tracks/">Study tracks</a>
    </article>
    <article>
      <h3>Media queries</h3>
      <p>Test a narrow viewport.</p>
      <a href="/notes/python-full-stack/mobile-first-media-queries/">Test breakpoints</a>
    </article>
  </div>
</section>
```

Append these declarations below the original rule. The fixed width is a laboratory control. Remove the width declaration when you finish measuring so that the block fills its available space again.

```css
.catalogue { width: 752px; }
.catalogue > article {
  min-width: 0;
  overflow-wrap: anywhere;
  padding: 16px;
  border: 1px solid #c0cde1;
  border-radius: 12px;
  background: #f7f9fc;
  color: #172033;
}
.catalogue h3 { margin-top: 0; }
```

Open the Elements panel and select the catalogue. Enable the grid overlay. Look for the vertical boundaries around the first card. Two neighbouring grid lines delimit a column track. Horizontal lines delimit row tracks. A column and a row intersect in a cell. An item can occupy one cell or span a rectangular area containing several cells.

The four articles are direct children of the grid container. The headings and paragraphs inside an article participate in that article's own layout. If you wrap all four articles in one extra div, the grid will see one child and put the wrapper into the first cell. This is a useful first check when a component looks correct in isolation and stacks unexpectedly after integration.

## Read the track expression from the inside out

The expression `min(100%, 240px)` gives the minimum track size for this example. In a 200-pixel content box, a minimum of 240 pixels would force a horizontal overflow. Taking the smaller value allows a single track to fit. Inside a 900-pixel box, the smaller value is 240 pixels, which gives the repetition algorithm a useful target.

The next layer, `minmax(..., 1fr)`, gives each track a flexible maximum. A fraction represents a share of the space left for flexible tracks. Here every track has the same weight. With sufficient space and equal minimums the columns end up the same size. The gaps still occupy real pixels. Dividing the entire container width by the column count would count that space twice.

Finally, `repeat(auto-fit, ...)` makes the browser calculate how many repetitions fit and collapse unused tracks after placement. We can predict the capacity without guessing a device breakpoint. For N columns at least 240 pixels wide, there are N minus one interior gaps of 16 pixels each. Multiply the minimum width by N and add those gaps.

| Content width | Capacity | Width per occupied column with four cards |
| --- | --- | --- |
| 200px | 1 | 200px |
| 495px | 1 | 495px |
| 496px | 2 | 240px |
| 751px | 2 | 367.5px |
| 752px | 3 | 240px |
| 1007px | 3 | 325px |
| 1008px | 4 | 240px |

At 751 pixels, subtract one gap and divide the remaining 735 pixels by two. The fractional result is valid. Browser tools may show a rounded integer if you inspect a measurement such as `offsetWidth`. Use the bounding rectangle when you want to observe fractions.

```javascript
const grid = document.querySelector(".catalogue");
console.table(Array.from(grid.children, card => {
  const box = card.getBoundingClientRect();
  return {
    title: card.querySelector("h3").textContent,
    width: box.width,
    left: box.left,
    top: box.top
  };
}));
```

At 752 pixels, the first three entries should share a top coordinate. The fourth entry starts another row and shares its left coordinate with the first. The page margin may change all the left coordinates together. Compare their differences to see the track spacing.

## Investigate a partially filled row

The fourth card does not automatically expand across the second row. Each column already contains a card in the first row. Grid considers the entire track when it determines whether the track is empty. Students often expect the final card to occupy all the remaining horizontal space because they have seen a growing flex item do that on a new flex line.

Hide the last two articles in the Elements panel using `display: none`. At 752 pixels, two occupied tracks now divide 736 pixels, giving each card 368 pixels. Change `auto-fit` to `auto-fill` in the Styles panel. The two cards shrink back to 240 pixels each. A third slot stays available. A catalogue with a stable thumbnail size might benefit from this behaviour when filtering produces only a few matches.

Restore all cards. If the fourth article is a summary that genuinely belongs across the whole row, mark that intent with a class and assign it the full width explicitly.

```css
.catalogue > .summary { grid-column: 1 / -1; }
```

The negative line number counts backwards from the end of the explicit grid. It remains meaningful when the column count changes. Apply it only to a summary. Styling the last child regardless of its meaning could turn a normal search result into a highlighted result whenever a filter changes.

## Use named areas for a page with distinct regions

The catalogue contains repeated peers. The surrounding page contains different kinds of content. A named template can describe the relationship between the title, filters and results. Try this separate example with the heading first, the form second and the results third in the document.

```html
<main class="search">
  <h1>Find a lesson</h1>
  <form>
    <label>Topic <input name="topic"></label>
    <button>Search</button>
  </form>
  <section aria-label="Matches">Four lessons available</section>
</main>
```

```css
.search {
  display: grid;
  gap: 1rem;
  grid-template-areas: "title" "filters" "matches";
}
.search > h1 { grid-area: title; }
.search > form { grid-area: filters; }
.search > section { grid-area: matches; min-width: 0; }
.search input { box-sizing: border-box; max-width: 100%; }
@media (min-width: 48rem) {
  .search {
    grid-template-columns: 14rem minmax(0, 1fr);
    grid-template-areas:
      "title title"
      "filters matches";
  }
}
```

Each quoted string describes a row. The title occupies two adjacent cells in the wider template. Every row must have the same number of cells within a template, and each named region must form a rectangle. Try spelling the second title cell as a dot to leave it empty. Then repeat the title in just the lower left cell as well as both top cells. The resulting L shape makes the declaration invalid. Inspect which earlier value wins when the browser discards it.

## Debug content that refuses to fit

Replace the first heading with a long build identifier containing no spaces. Disable `overflow-wrap` and observe whether the text crosses the border. A track can fit the available space while something inside the card still paints outside it. Giving the text a wrapping opportunity solves a different problem from changing the width of the track.

For a lesson image, try `max-inline-size: 100%` and `block-size: auto`. For a code sample where line breaks carry meaning, keep the original formatting and allow the code block to scroll horizontally. Test these cases individually. Hiding overflow on the entire page can conceal inaccessible content and make the layout appear fixed.

**Interview follow-up. Where did the second row come from?** The template defined columns only. The placement algorithm exhausted the available cells and created an implicit row. Set `grid-auto-rows: minmax(8rem, auto)` to give those rows a minimum height while allowing longer explanations to grow. Compare two rows with very different text lengths and observe which row changes when the text expands.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **CSS Grid and Responsive Tracks** | An empty column leaves a wide gap | Compare auto-fill with auto-fit on sparse rows |
| [Flexbox Alignment](/notes/python-full-stack/flexbox-alignment/) | A long filename pushes a button away | Allow the text item to shrink and wrap |
| [Mobile First Media Queries](/notes/python-full-stack/mobile-first-media-queries/) | Zoom hides the submit button | Reflow controls and contain overflow within wide content |

## Interview question

**How does auto-fill differ?**

Empty tracks remain reserved. Auto-fit collapses them so occupied tracks can expand.

## Practice exercise

Compare two cards at 1000 pixels using both policies. Try named grid-template-areas for a fixed sidebar.

### Check your solution

With a 16-pixel gap and 240-pixel track minimum, three tracks fit at 1000 pixels. Auto-fit can collapse the unused third track and expand the occupied two.

## Key takeaways

- Compare auto-fill with auto-fit on sparse rows.
- Grid positions content across rows and columns using explicit or automatically created tracks.

**Next:** [Mobile First Media Queries](/notes/python-full-stack/mobile-first-media-queries/).
