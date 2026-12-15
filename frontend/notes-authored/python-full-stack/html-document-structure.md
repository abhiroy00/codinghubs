---
title: HTML Document Structure
description: Build a complete HTML5 lesson page with a doctype, language, metadata, viewport, headings and accessible navigation. Inspect the DOM and fix parsing mistakes.
---
## The idea in one sentence

**The document head supplies metadata while the body contains the accessible page content.**

## A practical example

A phone shows a tiny desktop-sized timetable despite flexible columns.

**Study focus** — HTML5 structure: doctype, head, body, semantic tags

Use a practice page and the browser developer tools.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Weekend timetable</title>
</head>
<body><main><h1>Weekend classes</h1></main></body>
</html>
```

## How it works

The doctype selects standards mode. The viewport declaration connects layout width to device width. The tab and visible heading serve different purposes.

### A closer look

Place the character declaration early so the parser knows how to interpret the bytes. A mismatched file encoding can still corrupt Hindi text even when a meta element says UTF-8. Save the file in the same encoding and check the HTTP Content-Type header. Use a distinct document title for each lesson so learners can identify several open tabs.

## Build a page that still works without presentation rules

A learner downloads a revision page before a train journey. The stylesheet is unavailable and the JavaScript bundle never finishes loading. The title, progress instructions and practice question should still make sense. That is a useful design test for an HTML document. Its markup should communicate the order and purpose of the material even before the visual layer appears.

HTML describes elements, their attributes and the relationships between them. A start tag opens an element, its content appears inside it and an end tag closes it. Some elements such as meta, img and input are void elements and cannot contain children. Treating all of these elements as interchangeable containers makes the resulting page harder for browsers and assistive tools to interpret.

## Write the smallest useful lesson page

Save this example as index.html in a fresh practice folder. Open it in a browser and inspect the browser tab, the first visible heading and the link near the top. Every important action in this example works without a script.

```html
<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport"
        content="width=device-width, initial-scale=1">
  <title>Python ranges and loops | Lab 4</title>
  <meta name="description"
        content="Predict the output of three short Python loops.">
</head>
<body>
  <a href="#lesson">Skip to lesson</a>
  <header>
    <p>Python foundations</p>
    <nav aria-label="Course">
      <a href="./index.html">Current lesson</a>
    </nav>
  </header>
  <main id="lesson">
    <h1>Python ranges and loops</h1>
    <p>Read each range before running the program.</p>
    <section>
      <h2>Predict the output</h2>
      <pre><code>print(list(range(2, 7, 2)))</code></pre>
      <details>
        <summary>Check your answer</summary>
        <p>The values are 2, 4 and 6.</p>
      </details>
    </section>
  </main>
  <footer><p>Lab 4 of 8</p></footer>
</body>
</html>
```

Follow the document from top to bottom. The head supplies information about the document. The body contains the content people interact with. The details element provides an answer that can be opened and closed with native browser behaviour. A learner using a keyboard should be able to reach the summary, activate it and discover the explanation.

## What the doctype changes

The short HTML doctype is a declaration at the beginning of the document. It helps browsers select standards mode. It is not a visible heading or a container for content. Documents without an appropriate doctype can enter a compatibility mode that emulates historical browser behaviour. Layout differences in that mode can make a perfectly reasonable CSS calculation appear incorrect.

Open the browser console on the practice page and run the following inspection. The console exposes the document object representing the current page.

```javascript
console.log(document.compatMode)
console.log(document.doctype.name)
console.log(document.documentElement.lang)
console.log(document.characterSet)
```

The expected values for the example include CSS1Compat, html, en-IN and UTF-8. CSS1Compat is the browser's compatibility label for a standards-compatible mode. As an experiment, save a copy without the doctype and inspect compatMode again. On a plain HTML page without a doctype the value will normally become BackCompat. The second expression also needs a guard in that copy because document.doctype can be null.

## Choose a language and an encoding deliberately

The lang attribute identifies the human language of the document. It can help assistive software choose a pronunciation convention. A language tag such as en-IN identifies English as used in India. When a short phrase switches language, add a lang attribute to the smallest relevant element instead of changing the language of the entire page.

```html
<p>The Hindi word for a book is
  <span lang="hi">किताब</span>.
</p>
```

The charset declaration addresses a different problem. It tells the parser how bytes should be interpreted as characters. UTF-8 is an encoding that can represent both English text and the Hindi word in the example. Save the actual file using UTF-8 and place the declaration near the beginning of the head. When serving HTML over HTTP, verify the character set specified by the response as well.

A learner might see the correct English words and corrupted currency symbols. Check the original file's encoding, the response header and the document's reported character set before changing the text. A badly decoded document can still contain perfectly sensible HTML structure.

## Give the document a useful identity

A tab title has to make sense when the rest of the page is invisible. Imagine opening six different tutorials whose titles all say Notes. Switching between tabs becomes guesswork. A title including the specific lesson and a brief course identifier is easier to recognise in a bookmark, browser history or search result.

The visible heading serves a reader who has already arrived. A title such as Python ranges and loops followed by Lab 4 can coexist with a shorter main heading. The two should describe the same underlying topic. A concise description should explain what the learner will be able to do, rather than repeating the title mechanically.

| Element | Primary purpose | Where to inspect it |
| --- | --- | --- |
| title | Identify this document | Browser tab or document.title |
| meta description | Summarise the content | Head in the Elements panel |
| h1 | Announce the page topic | Visible document and heading navigation |
| h2 | Name a major subsection | Visible outline |
| summary | Label an expandable explanation | Keyboard and accessibility tree |

A page description is a candidate summary for search systems. A search engine may select other visible text for a particular query. Keep the actual explanation present in the document so readers receive the content promised by the title.

## Understand the viewport on a phone

The viewport declaration requests a layout width based on the device's CSS viewport. Without it, a mobile browser can choose a wider layout and scale the result down. Text may become uncomfortably small even though the page appears to fit. A correct viewport declaration is only the beginning. A fixed-width table or an overflowing code block can still exceed the available space.

Try the following temporary style in the head. The reader can scroll a wide code sample locally while ordinary paragraphs continue to wrap within the page. Keep zoom available to people who need larger text.

```html
<style>
  body { margin: 1rem; font: 1rem/1.6 system-ui; }
  main { max-width: 65ch; margin-inline: auto; }
  pre { overflow-x: auto; padding: 1rem; background: #edf3ff; }
  a:focus-visible { outline: 3px solid #153b73; }
</style>
```

Check the page at 320, 375 and 768 CSS pixels. Increase the browser zoom and verify that the summary control remains reachable. The width of a CSS pixel is a layout concept. Different screens can use different numbers of physical pixels to render the same CSS measurement.

## Compare source text with the parsed DOM

The HTML parser can repair certain malformed structures. That makes the page surprisingly forgiving, but it can create a difference between the source you wrote and the tree that JavaScript will query. A paragraph containing a block-level section is a common example.

```html
<p>Before the task
  <section><h2>Exercise</h2></section>
  After the task
</p>
```

The parser closes the paragraph when it encounters the section. Text following that section is no longer part of the original paragraph. A later closing paragraph tag can even create an additional empty paragraph. Write two complete paragraphs around the section when that is the intended structure. Inspect the Elements tree rather than relying only on indentation in the source file.

## Practical review without a framework

Use the original working page for this checklist. The following console inspection reports how many main landmarks and primary headings the example contains, and whether the skip link points to an existing element.

```javascript
const link = document.querySelector('a[href^="#"]')
const target = document.getElementById(link.hash.slice(1))
console.log(document.querySelectorAll("main").length)
console.log(document.querySelectorAll("h1").length)
console.log(target?.tagName)
console.log(document.title)
```

The expected results are one main, one primary heading, MAIN and the descriptive title. Change the main ID without updating the link and repeat the inspection. The target becomes unavailable while the visible page still looks nearly identical. This is why keyboard testing and structural checks add information that a screenshot alone cannot provide.

**Interview follow-up. Why use the native details element for this answer?** Its summary supplies an interactive label and the browser manages the open state. A custom control could work as well, but it would have to implement appropriate keyboard handling, focus behaviour and accessible state. Choose native behaviour when it matches the intended interaction, then test the actual page with the controls that learners use.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **HTML Document Structure** | The page looks tiny on phones | Check the viewport declaration and fixed-width elements |
| [HTTP, DNS and Browser Requests](/notes/python-full-stack/http-dns-and-browser-requests/) | The shell loads without results | Inspect the API request separately from the document |
| [HTML Links, Tables and Forms](/notes/python-full-stack/html-links-tables-and-forms/) | A field disappears from the request | Inspect the name and disabled properties |

## Interview question

**Why declare language?**

Assistive software can choose a suitable pronunciation model.

## Practice exercise

Change the title alone and inspect the tab, page heading and accessibility tree.

### Check your solution

The browser tab and the saved bookmark label can change while the visible heading remains the same. Inspect both the head and main elements to verify why.

## Key takeaways

- Check the viewport declaration and fixed-width elements.
- The document head supplies metadata while the body contains the accessible page content.

**Next:** [HTML Links, Tables and Forms](/notes/python-full-stack/html-links-tables-and-forms/).
