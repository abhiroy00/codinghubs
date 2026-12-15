---
title: Mobile First Media Queries
description: Learn mobile-first CSS media queries with a responsive lesson search page. Choose breakpoints from content and test zoom, keyboard access and long titles.
---
## The idea in one sentence

**Mobile-first styles establish a usable narrow layout before adding wider arrangements.**

## A practical example

A filter panel steals half the reading area on a phone.

**Study focus** — Responsive design: media queries, mobile-first approach

Use a practice page and the browser developer tools.

```css
.results { display: grid }
@media (min-width: 48rem) {
 .results { grid-template-columns: 14rem minmax(0, 1fr) }
}
```

## How it works

Small screens stack the children. At the breakpoint the first track reserves room for filters and the second can shrink below intrinsic content width.

### A closer look

A responsive image with width limited to its parent still needs a preserved aspect ratio. Supply intrinsic width and height so the browser reserves space while downloading. For a wide code example allow scrolling inside the code region rather than making the whole page wider. Verify that the form and navigation remain reachable at increased text size.

## Decide what the smallest layout must do

Suppose a student wants to find a Python exercise during a short bus ride. They need to enter a search term, select a difficulty, submit the form and scan the results. Write those actions down before drawing columns. The narrow layout needs a clear path through all four actions. Removing the difficulty control to save space would change what the student can find.

Use the same page later on a laptop, with a code editor beside the browser. The browser window may be narrower than the screen of a tablet. A layout based on available space can handle both situations. Device names give you very little information about how much room the text actually has.

A media query evaluates a condition. When the condition matches, the rules inside participate in the ordinary CSS cascade. When it stops matching, those rules stop participating. The browser can repeat this process while the page is open. Resizing a window, rotating a phone or increasing browser zoom may change the result without reloading the page.

## Build a lesson finder in one document

Save the following as `finder.html`. Add the CSS from the next two blocks inside the style element. This page uses an ordinary GET form so you can inspect the submitted query in the address bar. There is no search service attached to the example. The result cards remain fixed while you experiment with layout.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Find a Python exercise</title>
  <style></style>
</head>
<body>
  <main>
    <h1>Find a Python exercise</h1>
    <div class="results">
      <form>
        <label for="term">Search lessons</label>
        <input id="term" name="q" type="search">
        <label for="level">Difficulty</label>
        <select id="level" name="level">
          <option value="all">All levels</option>
          <option value="intro">Beginner</option>
        </select>
        <button>Apply filters</button>
      </form>
      <section aria-labelledby="matches">
        <h2 id="matches">Practice exercises</h2>
        <article>
          <h3>Count repeated words</h3>
          <p>Build a frequency table from a short paragraph.</p>
        </article>
        <article>
          <h3>summarise_attendance_for_evening_python_workshops</h3>
          <p>Calculate how many sessions each student attended.</p>
        </article>
      </section>
    </div>
  </main>
</body>
</html>
```

The viewport declaration tells mobile browsers to use the device width in CSS pixels for the initial layout. Without it a mobile browser may lay out a page on a wide virtual canvas and scale everything down. A desktop window resized to 360 pixels might then give a misleading impression of how the same page opens on an actual phone.

```css
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  font: 1rem/1.5 system-ui, sans-serif;
  color: #172033;
  background: #f7f9fc;
}
main {
  max-width: 72rem;
  margin-inline: auto;
  padding: 1rem;
}
.results {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}
form {
  display: grid;
  gap: 0.5rem;
}
input, select, button {
  font: inherit;
  width: 100%;
  min-width: 0;
  padding: 0.625rem;
}
button {
  background: #153b73;
  color: white;
  border: 0;
  border-radius: 0.5rem;
}
article {
  background: white;
  padding: 1rem;
  margin-block: 1rem;
}
h1, h2, h3 { overflow-wrap: anywhere; }
h2 { margin-top: 0; }
```

Open the page before adding any media query. At a width of 320 CSS pixels with a default font size of 16 pixels, the main element uses 16 pixels of padding on each side. That leaves 288 pixels for the form. The border-box rule keeps each control's padding inside that allocation. The article consumes another 32 pixels in padding, so the long function name has only 256 pixels of line space. Look at the wrap inside the identifier.

The label and input are separate elements, linked through matching `for` and `id` attributes. Click the search label and verify that the field receives focus. Tab to the select and then to the button. A layout change should preserve that sequence. In particular, moving the form into a sidebar requires no second copy of the controls.

## Choose a breakpoint by working backwards

Start by measuring what each region needs. Suppose the form is comfortable at 14rem and the result panel needs approximately 31rem for the headings and descriptions you tested. Add a 1rem gutter and 2rem for the outer padding. Your first candidate is 48rem. This number expresses a design decision about this particular content. A different menu, language or typeface could justify changing it.

```css
@media (min-width: 48rem) {
  .results {
    grid-template-columns: 14rem minmax(0, 1fr);
  }
}
```

Only the column definition changes. The text, colours, padding and labels come from the earlier rules at every width. Put the conditional declaration after the base rule. If a later rule of equal specificity resets the columns, a matching media query alone will not make the sidebar appear.

| Viewport with a 16px initial font | Form position | Expected result width without a scrollbar |
| --- | --- | --- |
| 320px | Above results | 288px |
| 767px | Above results | 735px |
| 768px | Left of results | 496px |
| 900px | Left of results | 628px |
| 1280px | Left of results | 880px |

At 1280 pixels the maximum width of the main element limits further growth. Subtract 32 pixels of padding, 224 pixels for the form and 16 pixels for the gap from 1152 pixels. The remaining 880 pixels belong to the results. A visible vertical scrollbar can reduce the actual content width. Measure the main element when the arithmetic differs by a small amount.

## Observe the transition from the console

Open the responsive viewport controls in Chrome. Keep the height large enough to avoid a scrollbar during the first measurement. Type this snippet once, then drag the edge of the viewport across the breakpoint.

```javascript
const wide = matchMedia("(min-width: 48rem)");
function reportLayout() {
  const layout = document.querySelector(".results");
  const root = document.documentElement;
  console.table({
    viewport: window.innerWidth,
    matches: wide.matches,
    columns: getComputedStyle(layout).gridTemplateColumns,
    overflow: root.scrollWidth > root.clientWidth
  });
}
wide.addEventListener("change", reportLayout);
reportLayout();
```

The listener runs when the condition switches between true and false. Dragging from 800 to 850 pixels keeps the condition true, so there is no new report. Call `reportLayout()` manually if you want a measurement at another width on the same side. Use `wide.removeEventListener("change", reportLayout)` when you finish.

With the usual 16-pixel initial size, the console should report a single column at 767 pixels and two columns at 768 pixels. Try increasing the browser's default font size to 20 pixels in a separate test profile. The 48rem threshold then corresponds to 960 CSS pixels. Relative units in media conditions use the initial font size. Changing the page's own `html` font-size declaration is a different experiment and need not move the breakpoint.

## Run a reflow and keyboard audit

1. At desktop width, enter a search phrase and select Beginner. Move focus to the submit button without activating it.
2. Increase browser zoom until the filter form moves above the results. Check that the input retains its value and the focused control remains reachable. Scroll vertically if necessary.
3. At a narrow width, replace the function name with a much longer string in the Elements panel. Disable `overflow-wrap: anywhere` briefly. Observe which element first extends beyond its container.
4. Restore wrapping and increase the button label to several words. A button with vertical padding can grow to accommodate a second line. A fixed height might clip it.
5. Return to the original zoom. Submit the form and inspect the query parameters. The successful controls should supply the same names at both widths.

For a large timetable or a preformatted Python traceback, wrapping every token can make relationships difficult to read. Place that content in its own scrollable region and check that keyboard users can reach and scroll it. Keep the surrounding explanation within the page width. This lets a student consult a wide example without moving the search controls off screen.

## Interview discussion

**Can two minimum-width queries apply simultaneously?** Yes. At 70rem both a 48rem and a 64rem minimum condition match. Different properties can combine. When both set the same property, inspect the cascade, including specificity and source order. Keeping related enhancements in increasing width order makes equal-specificity rules easier to follow.

**What if the finder appears inside a narrow dashboard panel?** A viewport condition can match even when the panel has very little space. Measure the containing panel. For repeated cards, the automatic sizing approach in the [Grid lesson](/notes/python-full-stack/css-grid-and-responsive-tracks/) can adapt directly to that space. For a component that must change its internal arrangement based on an ancestor's width, consider a container query and retain the usable single-column default.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Mobile First Media Queries** | Zoom hides the submit button | Reflow controls and contain overflow within wide content |
| [CSS Grid and Responsive Tracks](/notes/python-full-stack/css-grid-and-responsive-tracks/) | An empty column leaves a wide gap | Compare auto-fill with auto-fit on sparse rows |
| [CSS Variables and Motion](/notes/python-full-stack/css-variables-and-motion/) | Feedback vanishes without motion | Retain an explicit status label after transitions |

## Interview question

**Why choose a content breakpoint?**

Device names cannot predict zoom, language or available window width.

## Practice exercise

Test just below and above the threshold with a long unbroken title. Add overflow-wrap where necessary.

### Check your solution

The layout changes at the configured rem threshold. The long title should wrap within its own track and ordinary page content should never require horizontal scrolling.

## Key takeaways

- Reflow controls and contain overflow within wide content.
- Mobile-first styles establish a usable narrow layout before adding wider arrangements.

**Next:** [CSS Variables and Motion](/notes/python-full-stack/css-variables-and-motion/).
