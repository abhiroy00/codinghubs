---
title: CSS Box Model
description: Calculate CSS content, padding, border and margin widths. Measure border-box cards in Chrome, diagnose overflow and compare normal flow with Flexbox gaps.
---
## The idea in one sentence

**The box model separates content, inner padding, border and external margin.**

## A practical example

A 300 pixel card overflows its 300 pixel parent after padding is added.

**Study focus** — Box model: margin, border, padding, content

Use a practice page and the browser developer tools.

```css
.card {
  width: 300px;
  padding: 16px;
  border: 2px solid navy;
  box-sizing: border-box;
}
```

## How it works

Content-box would consume 336 pixels before margins. Border-box reserves 32 pixels for padding and four for borders inside 300, leaving 264 for content.

### A closer look

Vertical margins of adjacent blocks in ordinary flow can collapse. Two positive margins of 16 and 24 pixels may create 24 pixels of separation instead of 40. Flex and grid items do not collapse margins in that way. When a shared layout owns spacing, using gap can make the distance between cards easier to calculate and change consistently.

## Measure a card before you change its CSS

A notes library has a column exactly 320 CSS pixels wide. The designer asks for a full-width card, sixteen pixels of internal spacing on each side, a one-pixel outline around the surface and twelve pixels of separation from the next card. You set width to 100 percent, add the spacing and see a horizontal scrollbar. The width declaration is valid. The misunderstanding is which part of the card that width describes.

Imagine putting a printed worksheet into a folder. The worksheet occupies the content area. The clear space between the worksheet and the edge of the folder acts like padding. A visible stitched edge acts like the border. The distance between two separate folders acts like margin. Clicking empty padding inside a linked card can still activate the card. Clicking the external margin does not activate the card itself.

```text
Margin outside the element
  +-----------------------------------+
  | Border                            |
  |   Padding                         |
  |     +-----------------------+     |
  |     | Content               |     |
  |     +-----------------------+     |
  |                                   |
  +-----------------------------------+
```

For the calculations below assume a plain block element in normal flow with no transforms, no scrollbar and enough room for its content. Real layouts can also impose min-width, max-width or flex sizing constraints. Establish the plain case before investigating those additional rules.

## Calculate both common sizing models

Under content-box, the declared width describes the content area. Horizontal padding and borders increase the outside width. Under border-box, the declared width normally includes both padding and borders. In either case external horizontal margins occupy additional space.

| Quantity | Content-box example | Border-box example |
| --- | --- | --- |
| Declared width | 320px | 320px |
| Left and right padding | 32px total | 32px total |
| Left and right borders | 2px total | 2px total |
| Content width | 320px | 286px |
| Visible border box | 354px | 320px |
| With 8px margin on both sides | 370px total | 336px total |

The final row explains why changing to border-box may still leave a scrollbar. A card already occupying all 320 pixels of the column has no additional room for sixteen pixels of outside horizontal margin. One solution is to put the outer breathing room on the parent through padding. Another is to let a normal block choose its automatic width instead of declaring 100 percent alongside fixed margins.

There is also a lower bound. If a declared border-box width is smaller than the padding and borders alone, the content area cannot become negative. The visible result may exceed that impossible declared size. Width calculations should account for unusually narrow containers and large spacing settings.

## Compare two cards in a browser

Create a practice file containing this example. The dashed outline makes the parent's edge visible without adding a border to the measurement. The fixed parent width is intentional for the experiment. Later you will replace it with a responsive width.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Box model lab</title>
  <style>
    .frame {
      width: 320px;
      outline: 2px dashed #2563eb;
    }
    .card {
      width: 100%;
      padding: 16px;
      border: 1px solid #153b73;
      margin-block: 12px;
      background: #edf3ff;
    }
    .content { box-sizing: content-box; }
    .border { box-sizing: border-box; }
  </style>
</head>
<body>
  <main class="frame">
    <div class="card content">Content-box lesson</div>
    <div class="card border">Border-box lesson</div>
  </main>
</body>
</html>
```

The first card extends thirty-four pixels beyond the parent's content width. The second aligns with the parent. Select the first card in the Elements panel and find its box model diagram. Change only padding from sixteen to twenty-four pixels. Under content-box the outer width increases by sixteen pixels, eight on each side. Under border-box the content loses sixteen pixels while the border width stays fixed.

## Verify the calculation with JavaScript

The browser offers several measurements that sound similar but describe different boundaries. Run this snippet on the preceding page. The absence of scrollbars and transforms makes the differences easy to interpret.

```javascript
for (const card of document.querySelectorAll(".card")) {
  const style = getComputedStyle(card)
  console.table({
    model: style.boxSizing,
    cssWidth: style.width,
    client: card.clientWidth,
    offset: card.offsetWidth,
    rectangle: card.getBoundingClientRect().width
  })
}
```

| Measurement | First card | Second card |
| --- | --- | --- |
| Computed CSS width | 320px | 320px |
| clientWidth | 352 | 318 |
| offsetWidth | 354 | 320 |
| Bounding rectangle width | 354 | 320 |

Client width includes padding and excludes borders and any occupied vertical scrollbar. Offset width includes the border and is an integer measurement. The bounding rectangle can retain fractional dimensions and reflect transforms. None of these measurements adds external margin. A computed width of 320px on both elements is therefore consistent with different visible sizes.

For a follow-up experiment apply `transform: scale(0.9)` to the second card. Its bounding rectangle becomes narrower while its normal layout allocation stays unchanged. A visual transform can change what someone sees without returning that space to neighbouring elements. Avoid using scale as a substitute for correcting the underlying layout.

## Separate padding, borders, outlines and shadows

Padding creates inner space and expands the clickable surface of an interactive element. Margin adds distance around it. A border participates in box sizing. An outline can draw a visible focus indicator without changing the box dimensions. A box shadow also paints outside the normal box without allocating corresponding space for neighbouring cards.

Suppose a button gains a two-pixel border only on hover. Under automatic sizing the added border can move nearby controls. A transparent border in the resting state can reserve the same amount of space. A visible outline is another option for focus, provided it remains visible and is not clipped by an ancestor.

```css
.enrol {
  padding: 0.75rem 1rem;
  border: 2px solid transparent;
  background: #153b73;
  color: white;
}
.enrol:hover { border-color: #f4c542; }
.enrol:focus-visible {
  outline: 3px solid #2563eb;
  outline-offset: 3px;
}
```

## Understand collapsing vertical margins

Two neighbouring blocks in ordinary vertical flow can share a collapsed margin. Suppose the first paragraph has a positive bottom margin of 24 pixels and the following paragraph has a positive top margin of 16 pixels. Under conditions where those margins collapse, the gap is 24 pixels. A designer who expected forty may assume that one declaration was ignored.

Vertical margins can also collapse between a parent and its first or last in-flow child under specific conditions. If the first child's top margin appears to move the parent, inspect whether the parent has a separating border, padding or another formatting context. A parent using `display: flow-root` can prevent its own margins from collapsing with the margins of its children. It does not automatically prevent every adjacent sibling margin from collapsing inside it.

For a list of cards with uniform spacing, a container that uses grid and gap can make the responsibility clear. Set ordinary card margins to zero in that layout so the gap and the child margins do not add unexpectedly.

```css
.lessons {
  display: grid;
  gap: 1rem;
  padding: 1rem;
}
.lessons > article {
  margin: 0;
  padding: 1rem;
  border: 1px solid #d5dfec;
}
```

## Debug a narrow phone layout

Start with the root document and compare scrollWidth with clientWidth. If the content can scroll horizontally, inspect the widest element. A full-width child may have extra padding, an unbroken course URL may exceed the available line length or a nested table may have an intrinsic minimum wider than the column.

A common starting rule applies border-box consistently to ordinary elements and their generated boxes. Use it in a copy of the practice page after removing the explicit content-box override. The universal selector has low specificity and cannot override that class rule on its own.

```css
*, *::before, *::after { box-sizing: border-box; }
.frame { width: 100%; max-width: 320px; }
.card { overflow-wrap: anywhere; }
img { max-width: 100%; height: auto; }
```

Test a very long unbroken label and an ordinary sentence. The first should wrap when necessary. For a code sample where line breaks carry meaning, local horizontal scrolling can be more appropriate. Applying overflow hidden to the whole page can hide a real problem and make part of a control unreachable.

**Interview follow-up. How would you fit two cards into a 700-pixel content area with a twenty-pixel gap?** Subtract the gap first, then divide the remaining 680 by two. Each border box can occupy 340 pixels. If each has twelve pixels of padding and a two-pixel border on both sides, 312 pixels remain for content. A two-column Grid layout can perform the distribution automatically while the arithmetic remains useful for explaining what you see.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **CSS Box Model** | Adding borders causes overflow | Compute the border box and outside margins separately |
| [CSS Cascade and Specificity](/notes/python-full-stack/css-cascade-and-specificity/) | An override loses despite loading later | Compare cascade layer and selector specificity |
| [Flexbox Alignment](/notes/python-full-stack/flexbox-alignment/) | A long filename pushes a button away | Allow the text item to shrink and wrap |

## Interview question

**Does border-box include margins?**

Margins remain external and can still produce overflow.

## Practice exercise

Change padding to 24 pixels and calculate the new content width before inspecting DevTools.

### Check your solution

The inner content becomes 248 pixels because 48 pixels of horizontal padding and four pixels of border fit inside the same 300-pixel border box.

## Key takeaways

- Compute the border box and outside margins separately.
- The box model separates content, inner padding, border and external margin.

**Next:** [Flexbox Alignment](/notes/python-full-stack/flexbox-alignment/).
