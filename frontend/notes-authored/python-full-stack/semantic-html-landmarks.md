---
title: Semantic HTML Landmarks
description: Structure an HTML page with header, nav, main, article, section, aside and footer. Check named landmarks, keyboard navigation and heading order in a browser.
---
## The idea in one sentence

**Semantic elements describe regions and relationships independently of styling.**

## A practical example

A screen reader user wants to jump past repeated course links.

**Study focus** — HTML5 semantic elements: header, nav, section, article, footer

Use a practice page and the browser developer tools.

```html
<header><nav aria-label="Courses"><a href="/">All courses</a></nav></header>
<main><section><h1>Announcements</h1>
<article><h2>Lab moved</h2><p>Room 12</p></article>
</section></main>
<footer>Student services</footer>
```

## How it works

Navigation and main provide landmarks. The announcement remains meaningful independently, so article fits. Section groups related material under a heading.

### A closer look

Outline an announcement with headings before choosing font sizes. A heading level expresses hierarchy, so use CSS to make a subsection visually smaller without skipping levels. A site-wide footer and a footer inside an article refer to different content. A link to the main region can let keyboard visitors skip repeated navigation at the top of every page.

## Design a map for a visitor who cannot see the layout

Imagine calling a classmate and explaining how to reach the assignment instructions on a page. You might say to move past the course navigation, find the main lesson and look for the heading called Submit your work. If the only directions you can give are the blue box on the right or the third grey panel, a visitor using a different screen size or a screen reader has very little information to follow.

Semantic HTML gives the document a structure that remains meaningful when presentation changes. A landmark identifies a major region. A heading introduces a specific subject. A link or a button offers an operation. These pieces support different navigation strategies. A learner might jump straight to the main landmark, scan the headings and then tab to a submission link.

A heading and a landmark are not interchangeable. An h2 gives a subsection a visible and navigable heading. A named region gives assistive software another way to locate a significant area. Turning every paragraph into a landmark can create so much noise that a short list of headings becomes the easier route.

## Choose the element by answering one question

| Element | Question to ask before using it | Course example |
| --- | --- | --- |
| header | What introduces this page or content unit? | Course identity and top navigation |
| nav | Are these links a principal navigation group? | Course modules or lesson links |
| main | What is the primary content of this view? | The current lesson |
| article | Could this content be reused as a self-contained item? | A lab announcement |
| section | Is this a distinct subject within a larger whole? | Testing the completed solution |
| aside | Is this supporting content separate from the main explanation? | Suggested reference material |
| footer | What closes or describes the surrounding unit? | A revision date or author credit |
| div | Is grouping needed only for styling or scripting? | A two-column layout wrapper |

A header inside an article introduces that article. Its role differs from the header at the top of the document. Similarly, an article footer containing a lecturer's name should not be mistaken for the site-wide region containing institutional links. The surrounding HTML determines how several native elements are exposed to accessibility tools.

## Build a course page with two navigation groups

Save this complete example and open it in a browser. Read the source order before adding any styling. The links point to local fragment identifiers so the page can be explored without an internet connection.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Submission checklist | Web lab</title>
</head>
<body>
  <a href="#content">Skip to lesson</a>
  <header>
    <p>Web development lab</p>
    <nav aria-label="Course">
      <a href="#overview">Overview</a>
      <a href="#assignment">Assignment</a>
    </nav>
  </header>
  <main id="content" tabindex="-1">
    <h1>Submission checklist</h1>
    <nav aria-labelledby="contents-heading">
      <h2 id="contents-heading">On this page</h2>
      <a href="#prepare">Prepare your files</a>
      <a href="#verify">Test the page</a>
    </nav>
    <section id="overview">
      <h2>Overview</h2>
      <p>Build a readable page that works with a keyboard.</p>
    </section>
    <article id="assignment">
      <header>
        <h2>Assignment instructions</h2>
      </header>
      <section id="prepare">
        <h3>Prepare your files</h3>
        <p>Include the HTML document and its local assets.</p>
      </section>
      <section id="verify">
        <h3>Test the page</h3>
        <p>Follow each link using the keyboard.</p>
      </section>
      <footer>Reviewed by the teaching team</footer>
    </article>
  </main>
  <aside aria-labelledby="help-heading">
    <h2 id="help-heading">Lab help</h2>
    <p>Bring your device to the next question session.</p>
  </aside>
  <footer>Web development programme</footer>
</body>
</html>
```

The first navigation uses aria-label because it has no separate visible heading describing the group. The second uses aria-labelledby to refer to an existing heading. If a designer changes On this page to Lesson contents, the accessible name follows the visible text. Keeping one source of wording reduces the chance of users hearing one name while their sighted classmates read another.

The negative tabindex on the main element allows it to receive focus as a navigation target without adding an extra ordinary Tab stop. The skip link is the first interactive control. Test what happens after activating it, including which control receives the next Tab. Scrolling to the correct coordinates is only part of the intended experience.

## Read the heading hierarchy as an outline

The main heading identifies the current page. Major sections use level two. The two steps inside the assignment use level three because they belong to that assignment. The Lab help heading returns to level two because it is a sibling topic rather than a third assignment step.

```text
Submission checklist
  On this page
  Overview
  Assignment instructions
    Prepare your files
    Test the page
  Lab help
```

The appropriate level is determined by content hierarchy. If Test the page looks too large on a phone, change its font size with CSS. Replacing h3 with h5 purely to obtain smaller letters would suggest a deeper structure that the surrounding document does not actually have.

As a practical editorial check, copy only the headings into a separate list. Ask a classmate where they would look for the final verification step. If the answer is unclear, improve the wording of the heading before adding more layout decoration.

## Separate an article from a section

A course catalogue may contain several announcements. Each announcement can have a title, author, date, message and permanent link. If one announcement can appear independently in an email digest, article is a meaningful candidate. Its internal topics may still use section elements. A short sentence inside the message usually needs only a paragraph.

A section does not automatically need an accessible landmark name. A meaningful heading can already make it easy to discover. Where a region is important enough to appear in a landmark list, associate its visible heading through aria-labelledby. Use the same judgement for navigation. A pair of reference links inside a paragraph does not always deserve its own navigation landmark.

## Inspect the structure with browser tools

Open the console on the example document and run this inspection. It collects visible heading text and identifies which labels the two navigation elements were assigned. The code reads the relevant attributes directly. A complete accessible-name calculation follows additional rules, so use the browser accessibility tree to confirm the result.

```javascript
const headings = [...document.querySelectorAll("h1, h2, h3")]
console.table(headings.map(node => ({
  level: node.tagName,
  text: node.textContent.trim()
})))

for (const nav of document.querySelectorAll("nav")) {
  const id = nav.getAttribute("aria-labelledby")
  const name = id
    ? document.getElementById(id)?.textContent
    : nav.getAttribute("aria-label")
  console.log(name)
}
```

The expected group names are Course and On this page. Temporarily change contents-heading in the heading but leave the reference unchanged. The human-visible page looks the same, while the lookup no longer finds its target. Restore the match before continuing.

### Check every internal destination

```javascript
const localLinks = [...document.querySelectorAll('a[href^="#"]')]
const missing = localLinks.filter(link =>
  !document.getElementById(link.hash.slice(1)))
const ids = [...document.querySelectorAll("[id]")].map(el => el.id)
console.log("Missing targets", missing.length)
console.log("Unique IDs", ids.length === new Set(ids).size)
```

For the supplied example the first result is zero and the second is true. The selector targets ordinary fragment links using simple IDs. A production checker may also need to handle percent-encoded fragments and site-specific routing. This check verifies that a target exists. It does not prove that the link text describes the destination or that focus moves sensibly.

## Test the same content at different widths

Turn the main content and supporting material into a wide two-column layout through CSS. Keep the DOM sequence unchanged. On a phone the main lesson should remain ahead of the supplementary help. Walk through the page without using a mouse. If a visually reordered sidebar appears before the introduction while keyboard focus reaches it only after the final task, decide whether that visual order is genuinely helpful.

**Interview follow-up. Does using semantic tags guarantee accessibility?** The document can still contain unnamed controls, invalid references, hidden keyboard focus or misleading text. Native structure gives a useful starting point. Confirm the resulting names and roles, test the interaction order and verify the actual task with a keyboard. A learner should be able to find the assignment and reach its instructions without guessing what a visual panel represents.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Semantic HTML Landmarks** | Two navigation landmarks sound identical | Give each a distinct purpose-based accessible name |
| [HTML Links, Tables and Forms](/notes/python-full-stack/html-links-tables-and-forms/) | A field disappears from the request | Inspect the name and disabled properties |
| [CSS Cascade and Specificity](/notes/python-full-stack/css-cascade-and-specificity/) | An override loses despite loading later | Compare cascade layer and selector specificity |

## Interview question

**When is a div appropriate?**

Use a neutral wrapper for styling when no structural meaning is needed.

## Practice exercise

Add a second navigation area for support and distinguish the two accessible names.

### Check your solution

A landmark list should expose two meaningful navigation names. Moving between them should lead to the corresponding course links and support links without traversing every item.

## Key takeaways

- Give each a distinct purpose-based accessible name.
- Semantic elements describe regions and relationships independently of styling.

**Next:** [CSS Cascade and Specificity](/notes/python-full-stack/css-cascade-and-specificity/).
