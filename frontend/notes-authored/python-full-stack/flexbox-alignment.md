---
title: Flexbox Alignment
description: Learn how Flexbox distributes free space, changes axes and wraps items. Build a responsive course toolbar and measure grow, shrink, basis and alignment.
---
## The idea in one sentence

**Flexbox distributes space along a main axis and aligns items across the other axis.**

## A practical example

A toolbar needs its title at the start and a button at the end.

**Study focus** — Flexbox layout: flex-direction, justify-content, align-items

Use a practice page and the browser developer tools.

```css
.toolbar {
 display: flex;
 justify-content: space-between;
 align-items: center;
 gap: 12px;
}
```

## How it works

With a row direction the free horizontal space separates the items. Centre alignment positions them vertically. Gap preserves a minimum separation.

### A closer look

A long filename can stop a flex child from shrinking because its automatic minimum size may depend on content. Allow the text item to shrink with min-width zero and provide wrapping or deliberate truncation. Keep the action button usable. Test the longest realistic course name and enlarge the text before deciding that a single unwrapped toolbar is safe.

## Visualise the main axis before choosing a property

A lesson toolbar contains a title, a reading time and a bookmark button. On a wide screen the title should occupy the available width while the other items stay compact. On a phone the same controls should fit without pushing the button outside the screen. Flexbox works well here because the elements form a sequence and their widths depend on content.

A flex container arranges its direct children along a main axis. The perpendicular direction is the cross axis. The property flex-direction chooses the main direction. In ordinary horizontal English text, row places items from left to right and column places them from top to bottom. The direction of text and writing mode can change the physical meaning of start and end.

| Direction in horizontal left-to-right text | Main direction | Cross direction | What justify-content distributes |
| --- | --- | --- | --- |
| row | Left to right | Top to bottom | Remaining width |
| row-reverse | Right to left | Top to bottom | Remaining width |
| column | Top to bottom | Left to right | Remaining height |
| column-reverse | Bottom to top | Left to right | Remaining height |

Changing direction does not rewrite the document's reading order. If reversing a row makes the last control appear first visually, keyboard users can still reach the controls in their underlying DOM order. Keep the markup sequence meaningful and avoid using visual reversal to repair an incorrectly ordered interface.

## Construct the toolbar in a small page

Save this body fragment inside a page with a valid viewport declaration. A real bookmark button would need an event handler and stored state. This exercise concentrates on its size and position, so the example uses a labelled button without any data changes.

```html
<section class="lesson" aria-labelledby="lesson-title">
  <div class="toolbar">
    <h2 id="lesson-title">Understanding Python generators</h2>
    <span class="duration">12 min</span>
    <button type="button">Bookmark</button>
  </div>
  <p>This lesson follows a stream of classroom events.</p>
</section>
```

```css
* { box-sizing: border-box; }
.lesson {
  max-width: 48rem;
  padding: 1rem;
  border: 1px solid #d5dfec;
  font-family: system-ui;
}
.toolbar {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}
.toolbar h2 {
  margin: 0;
  font-size: 1.15rem;
  overflow-wrap: anywhere;
}
.toolbar button { padding: 0.65rem 1rem; }
@media (min-width: 36rem) {
  .toolbar { flex-direction: row; align-items: center; }
  .toolbar h2 { flex: 1 1 auto; min-width: 0; }
  .duration, .toolbar button { flex: 0 0 auto; }
}
```

On a narrow screen the controls stack and align with the text start. The breakpoint changes the layout to a row and centres the items along the cross axis. The heading may grow or shrink, while the duration and button use their natural widths. A long title can wrap over several lines without removing the action.

## Interpret the three parts of flex

The shorthand `flex: 1 1 auto` supplies grow, shrink and basis in that order. The basis provides the starting main size used during flexible layout. With auto the browser considers a specified main size when available, otherwise content can influence that starting point. Grow controls how additional space is shared. Shrink contributes to how a shortage is distributed.

Imagine a container whose inner width is 600 pixels. It holds three items, each with a starting width of 100 pixels. There are two fixed gaps of 15 pixels. Ignore padding, borders and minimum-size constraints for this calculation.

```text
Available width                     600
Three starting widths               300
Two gaps                             30
Extra width                          270
```

Give the first item a grow factor of two, the second a factor of one and the third a factor of zero. Divide the 270 extra pixels into three shares of 90. The first receives 180 extra pixels and ends at 280. The second receives 90 and ends at 190. The last stays at 100. The final widths plus both gaps add to 600.

The grow factors divide additional space. They do not establish the final widths in the same ratio unless the other contributions permit it. If two items must divide a region equally regardless of their short labels, a zero basis and equal growth are often an appropriate starting point.

## Measure a controlled growth example

Place the following elements in a separate practice page with at least 600 pixels of available width. The explicit dimensions make it possible to test the arithmetic against the browser result.

```html
<div class="measure">
  <div>A</div>
  <div>B</div>
  <div>C</div>
</div>
```

```css
.measure { display: flex; width: 600px; gap: 15px; }
.measure > div { flex: 0 1 100px; min-width: 0; }
.measure > div:first-child { flex-grow: 2; }
.measure > div:nth-child(2) { flex-grow: 1; }
```

```javascript
const cells = [...document.querySelectorAll(".measure > div")]
console.log(cells.map(cell => cell.getBoundingClientRect().width))
```

The expected widths are 280, 190 and 100. Now change the container width to 300 pixels. Its gaps still need thirty pixels and the starting widths still total three hundred. The shortage is thirty. With equal shrink factors and equal starting bases, each item gives up ten pixels. The expected widths become 90, 90 and 90.

## Explain why one long label breaks a row

Negative free space is distributed using scaled shrink factors, which depend on the item's flex base size. With equal shrink factors a wider starting item can surrender more pixels than a smaller item. For two starting widths of 300 and 100 with a shortage of 80, a simple unconstrained calculation removes 60 and 20 respectively. The resulting widths are 240 and 80.

A minimum width can interrupt that calculation. In many ordinary rows an item's automatic minimum can depend on its content. A long unbroken filename may resist shrinking below its intrinsic minimum. The result is a row that overflows even though shrink has a positive value.

Set `min-width: 0` on the text-bearing flex item where shrinking is appropriate. Then choose how its contents behave. A course title can wrap with overflow-wrap. A short filename preview might use ellipsis when the full name remains available elsewhere. A confirmation button should usually keep its label visible. Choose the rule according to what users must still be able to read.

## Distinguish three alignment mechanisms

Justify-content distributes free space remaining on the main axis after flexible sizing and auto margins. If a heading grows to occupy all remaining space, changing justify-content to space-between can have no visible effect. That behaviour often surprises someone expecting the property to insert a fixed gap.

Align-items controls the default cross-axis alignment of items on each line. Align-self lets an individual item choose another alignment. For example, a small status badge can align to the top of a tall multi-line title while the other controls remain centred.

Align-content distributes the group of flex lines when a wrapping container has enough extra cross-axis space. For an ordinary single-line container it does not provide the vertical centring many beginners expect. Check whether the container actually has extra height and more than one line before changing this property.

## Let controls wrap naturally

A filter bar can contain a changing number of course tags. An explicit breakpoint for every possible label combination would be brittle. Enable wrapping and allow the browser to place items on additional lines according to available space.

```css
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  align-items: center;
}
.filters > button {
  max-width: 100%;
  overflow-wrap: anywhere;
}
```

Each flex line distributes its own free space. If a row of course cards must share exact column boundaries with the row underneath, a two-dimensional Grid layout can express that relationship more directly. Use the [CSS Grid lab](/notes/python-full-stack/css-grid-and-responsive-tracks/) to compare a sparse last row under both arrangements.

**Interview follow-up. How would you push the final action to the end without separating every preceding control?** An automatic margin at the start of the action can absorb remaining main-axis space in a row. Try `margin-inline-start: auto` after removing growth from the title. Check narrow widths as well. With no remaining space the margin cannot create room, so a wrapping or stacked layout may still be necessary.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Flexbox Alignment** | A long filename pushes a button away | Allow the text item to shrink and wrap |
| [CSS Box Model](/notes/python-full-stack/css-box-model/) | Adding borders causes overflow | Compute the border box and outside margins separately |
| [CSS Grid and Responsive Tracks](/notes/python-full-stack/css-grid-and-responsive-tracks/) | An empty column leaves a wide gap | Compare auto-fill with auto-fit on sparse rows |

## Interview question

**Why does space-between appear ineffective?**

Without positive free space there is nothing extra to distribute.

## Practice exercise

Change flex-direction to column and give the container a height. Predict both alignment directions.

### Check your solution

Space now distributes vertically and items centre horizontally in the usual writing mode. Removing the fixed height can remove the extra space needed for the distribution.

## Key takeaways

- Allow the text item to shrink and wrap.
- Flexbox distributes space along a main axis and aligns items across the other axis.

**Next:** [CSS Grid and Responsive Tracks](/notes/python-full-stack/css-grid-and-responsive-tracks/).
