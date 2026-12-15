---
title: HTML Links, Tables and Forms
description: Create accessible links, images, tables and forms in HTML. Build a course comparison and registration form, inspect submitted values and test keyboard behaviour.
---
## The idea in one sentence

**HTML elements communicate the purpose of content and controls to browsers and assistive software.**

## A practical example

A workshop directory needs a searchable list and accessible registration links.

**Study focus** — HTML elements: headings, paragraphs, links, images, tables, forms

Use a practice page and the browser developer tools.

```html
<form action="/workshops/">
<label for="skill">Skill</label>
<input id="skill" name="q">
<button>Find workshops</button>
</form>
<p><a href="/python/">Python workshop details</a></p>
```

## How it works

Typing SQL sends q=SQL via GET. The id connects the label and the name supplies the query key. Use anchors for navigation and buttons for actions.

### A closer look

A disabled input does not normally appear in submitted form data. A read-only text input still contributes its value, although the server must treat it as untrusted. For a group of choices use a fieldset and legend. Inside a comparison table associate column headings with scope so a screen reader can announce the context of a single fee or date.

## Begin with the decisions a visitor needs to make

A student wants to compare two workshops, read the syllabus and request a seat. Each step calls for a different kind of HTML element. A link moves the reader to another resource. A table lets the reader compare the same attributes across several options. A form collects a decision and submits it. A heading names the section so someone who scans the page can find the right task.

Write the core content as a plain outline before adding controls. For this workshop page the outline contains one main topic, a comparison section, a syllabus link and a reservation section. A single heading followed by a wall of unrelated controls would force readers to infer the structure from visual placement.

## Choose a link or a button by its result

An anchor with an href has a destination. Browsers can copy its address, open it in another tab and expose it through a list of links. A button activates an action such as submitting a form or opening a filter panel. Styling both to look similar does not change their underlying behaviour.

```html
<h1>Weekend programming workshops</h1>
<p>
  <a href="/syllabus/python/">Read the Python workshop syllabus</a>
  <a href="#booking">Jump to seat selection</a>
</p>
<button type="button" id="compare">Show selected workshops</button>
```

The first link uses a root-relative path. It begins at the current site's root even if the current document lives inside several directories. The second looks for an element whose ID is booking. The final button needs behaviour supplied by a script. Its explicit type prevents accidental form submission if it is later moved inside a form.

Link text should identify the destination in isolation. A series of links all labelled Click here gives little information to somebody navigating through a list of available links. Put the course name and purpose directly in the anchor. When a link starts a download, identifying the file type and approximate size can help someone on a limited mobile connection.

## Describe images according to their purpose

The same photo can need different alternative text depending on its role. A classroom photograph beside a description of adjustable desks may help a learner evaluate the room. A repeated thumbnail beside a link that already identifies the same workshop may add no information.

```html
<figure>
  <img src="lab.webp" width="720" height="405"
       alt="Two rows of computers facing a shared demonstration screen">
  <figcaption>Practice room used for the Saturday lab</figcaption>
</figure>

<a href="/courses/sql/">
  <img src="sql-icon.svg" alt="" width="24" height="24">
  SQL workshop details
</a>
```

The photograph has a description of the visual information. The caption adds context about when the room is used. The icon has empty alternative text because the adjacent words already name the link. If an image is the only content inside an anchor, its alternative text normally needs to express the destination or action.

Width and height give the browser a useful aspect ratio before image data arrives. A responsive CSS rule can still limit the displayed width to its container while preserving that ratio. Avoid embedding essential timetables as images of text. Actual markup lets readers resize, search and navigate the information.

## Construct a table whose relationships survive styling

The following comparison uses one header row and one row header for each workshop. A learner landing on a single time value needs enough context to determine which course and which attribute the value describes.

```html
<table>
  <caption>Weekend lab schedule</caption>
  <thead>
    <tr>
      <th scope="col">Workshop</th>
      <th scope="col">Day</th>
      <th scope="col">Start time</th>
      <th scope="col">Seats remaining</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Python</th>
      <td>Saturday</td>
      <td><time datetime="10:00">10 am</time></td>
      <td>3</td>
    </tr>
    <tr>
      <th scope="row">SQL</th>
      <td>Sunday</td>
      <td><time datetime="14:00">2 pm</time></td>
      <td>0</td>
    </tr>
  </tbody>
</table>
```

The caption identifies what the entire table describes. The column heading Seats remaining and the row heading SQL give meaning to the zero. Put that zero in the text rather than relying only on a red cell background. Zero is a real inventory value. A missing update might instead need an explicit label such as Awaiting confirmation.

On narrow screens, first remove unnecessary columns and shorten overly verbose labels while preserving meaning. If comparison still requires a wide table, place it inside a horizontally scrollable region and give that region a useful accessible name. Check that keyboard users can reach and operate the overflow area. Avoid converting all table elements into unrelated blocks without checking whether the original header associations remain understandable.

## Build a native form that can submit without JavaScript

For this practice example use a GET form that previews a selection through a harmless query string. A real reservation changes server state and needs a properly protected POST endpoint. Avoid submitting personal details through the demonstration URL.

```html
<h2 id="booking">Preview your selection</h2>
<form action="./index.html" method="get">
  <fieldset>
    <legend>Choose a workshop</legend>
    <label>
      <input type="radio" name="course" value="python" required>
      Python on Saturday
    </label>
    <label>
      <input type="radio" name="course" value="sql" disabled>
      SQL on Sunday, currently full
    </label>
  </fieldset>

  <label for="quantity">Number of seats</label>
  <input id="quantity" name="seats" type="number"
         min="1" max="3" step="1" value="1" required
         aria-describedby="seat-help">
  <p id="seat-help">Choose between one and three seats.</p>

  <label>
    <input type="checkbox" name="materials" value="yes">
    Include practice materials
  </label>
  <button type="submit">Preview selection</button>
</form>
```

The radio buttons share a name, so they represent alternatives within one group. The fieldset and legend tell readers what the choices have in common. The disabled SQL option remains visibly explained. The label for the number field points to its unique ID. The server receives the separate name seats. The help paragraph is referenced through aria-describedby so it can supplement the field's accessible name.

## Inspect the values that actually leave the page

Select Python, enter two seats and check the materials option. On the practice form, run the following in the console before submitting. Use the form element containing the quantity input if the page also contains other forms.

```javascript
const form = document.getElementById("quantity").form
const fields = new FormData(form)
console.table(Array.from(fields.entries()))
console.log(new URLSearchParams(fields).toString())
```

The expected encoded result is `course=python&seats=2&materials=yes`. Text values from this form are strings, even when the number input displays digits. The receiving application must parse the quantity, check that it is an integer and verify current availability. A browser maximum reflects the information available when the form was produced.

| Change to the form | What the submitted data contains |
| --- | --- |
| Uncheck materials | The materials pair is absent |
| Remove the quantity name | The number remains visible but its pair is absent |
| Disable quantity | The disabled control is omitted |
| Set a text field to read-only | A named successful text control can still contribute its value |
| Add two checked boxes with one shared name | The same key can occur more than once |

Converting form entries directly into an ordinary object can discard repeated keys. For several selected skills, call `fields.getAll("skill")` to retrieve the entire collection. Decide whether a missing checkbox means false or whether your API requires an explicit boolean. The browser's submission convention and a JSON API contract are different layers.

## Lab review with a keyboard and a changing inventory

Save the table and the preview form in the body of the [HTML document from the previous lesson](/notes/python-full-stack/html-document-structure/). Start from the address bar and move through the page with Tab. Activate the fragment link, select the available workshop, edit the quantity using the keyboard and submit. Check the query string. Then enter four seats and confirm that the built-in browser constraints prevent ordinary submission.

For the final scenario assume the last two seats were taken by another student after the page loaded. The browser still shows three as the maximum. A real reservation endpoint must check capacity during the write, return a useful conflict message and retain the learner's valid selections. A static table can explain availability, while the final decision belongs to the system that owns the inventory.

**Interview follow-up. Can two controls share an ID?** IDs need to be unique in the document so that label associations and fragment navigation are unambiguous. Several controls can legitimately share a name when the server expects a group or repeated values. Test these two properties independently whenever a list of forms is generated from a template.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **HTML Links, Tables and Forms** | A field disappears from the request | Inspect the name and disabled properties |
| [HTML Document Structure](/notes/python-full-stack/html-document-structure/) | The page looks tiny on phones | Check the viewport declaration and fixed-width elements |
| [Semantic HTML Landmarks](/notes/python-full-stack/semantic-html-landmarks/) | Two navigation landmarks sound identical | Give each a distinct purpose-based accessible name |

## Interview question

**How should results be structured?**

Give each group a heading, meaningful images alternative text and a comparison table a caption and header cells.

## Practice exercise

Remove name and inspect the changed URL. Restore it and add a table comparing two workshop dates.

### Check your solution

Without a field name the typed skill is absent from the query. A restored name sends q and a correctly marked table associates each date with its header.

## Key takeaways

- Inspect the name and disabled properties.
- HTML elements communicate the purpose of content and controls to browsers and assistive software.

**Next:** [Semantic HTML Landmarks](/notes/python-full-stack/semantic-html-landmarks/).
