---
title: React Project Setup with Vite
description: Set up React with Vite and build a student roster. Trace index.html to createRoot, organise JSX files, diagnose import errors and verify the production preview.
---
## The idea in one sentence

**A React application needs an HTML mount point, a JavaScript entry and a component tree.**

## A practical example

A team moving from Create React App needs to trace where rendering begins.

**Study focus** — Create React App / Vite setup and project structure

Assume a React project with the named components and hooks imported.

```bash
npm create vite@latest roster -- --template react
cd roster
npm install
npm run dev
```

## How it works

Open the local development address. Follow index.html to src/main.jsx and the root render call into App.jsx. Components belong in source and static public files retain direct URLs.

### A closer look

A React root is attached to one existing DOM element. If the HTML ID and the lookup in main.jsx disagree, the mount fails before the first component appears. Inspect the initial console error and verify that the script path resolves. Clear the starter styles deliberately so template constraints do not distort later layout exercises.

## Follow a blank page back to its entry point

You join a team that maintains a classroom roster. The browser tab says “Student roster”, but the page under it is empty. One teammate starts editing the card design. Another checks the API. Before changing either, ask a smaller question. Can the browser display a heading from the root component?

A React starter has several pieces that must connect before any card appears. The browser receives an HTML document. A module script loads the application entry. That module finds a real DOM element and creates a React root. The root receives a component description. Each component can then describe the elements or children it needs. A broken connection near the beginning can make every later component appear faulty.

The exercise builds a roster from two local records. There is no request for student data. When you can see both names and course labels, you have tested the complete path from the HTML entry to a reusable component. That gives you a working baseline before introducing a service or router.

## Choose a clean working directory

Use the opening commands in a new practice folder. If you are using the supplied exercise source, open its folder and use the install and development scripts there. Scaffolding a second starter inside an existing exercise creates two manifests and makes it easy to run the wrong project.

Before changing files, open the manifest and inspect the scripts. Run `npm run` to see the available names. Check the installed React packages with `npm ls react react-dom --depth=0`. The component library and the browser renderer have related responsibilities. The browser entry below imports the root function from the client entry of React DOM.

A small working directory for this lesson looks like the following tree. The project may also include a lockfile, lint configuration and sample assets. Leave those in place while you establish the basic render.

```text
roster/
  index.html
  package.json
  vite.config.js
  src/
    main.jsx
    App.jsx
    StudentCard.jsx
    roster.css
```

Use the same capitalisation in the filenames and import statements. A path that happens to work on a case-insensitive development machine can fail on a different filesystem. A useful convention is to give a component file the same spelling as its principal exported component.

## Connect HTML to the browser renderer

Replace the practice project's `index.html` with the following document. The initial paragraph doubles as a diagnostic marker.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Student roster</title>
</head>
<body>
  <div id="root"><p>Starting the roster…</p></div>
  <script type="module" src="/src/main.jsx"></script>
</body>
</html>
```

If the browser shows the starting message indefinitely, the HTML reached the page. Something prevented the first successful React render from replacing that content. Inspect the module request and the first browser error. If even the title differs, confirm that the address belongs to the intended project.

Save the next block as `src/main.jsx`. The guard provides a precise error if a later edit changes the HTML identifier.

```jsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./roster.css";

const mount = document.getElementById("root");
if (!mount) {
  throw new Error("Expected a roster mount element with id root");
}

const root = createRoot(mount);
root.render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

The variable `mount` holds a browser element. The variable `root` holds the React object responsible for managing content inside that element. The JSX expression describes what belongs there. In this small application the root is created once at startup. Adding a second student requires another card in the tree. It requires no additional root.

Strict Mode helps expose development mistakes such as a render calculation that changes an array it received. You may see a diagnostic log more than once during development. Inspect the actual rendered list before concluding that duplicate students were added. A repeated calculation and two committed cards are different observations.

## Give the roster two reusable cards

Save this component in `src/StudentCard.jsx`. Its inputs are a name and a course. Both values come from the parent, so the same file can describe any number of cards.

```jsx
export default function StudentCard({ name, course }) {
  return (
    <article className="student">
      <h2>{name}</h2>
      <p>Enrolled in {course}</p>
    </article>
  );
}
```

Save the page component in `src/App.jsx`. It imports the card definition once and uses that definition twice. The browser receives two separate articles.

```jsx
import StudentCard from "./StudentCard.jsx";

export default function App() {
  return (
    <main>
      <h1>Saturday roster</h1>
      <div className="roster">
        <StudentCard name="Kavya" course="Python" />
        <StudentCard name="Rohan" course="SQL" />
      </div>
    </main>
  );
}
```

Finally, add `src/roster.css`. Start with one column. Once there is enough space, give each card an equal share of the available width.

```css
* { box-sizing: border-box; }
body {
  margin: 0;
  font: 1rem/1.5 system-ui;
  color: #172033;
  background: #f7f9fc;
}
main {
  max-width: 54rem;
  padding: 1rem;
  margin-inline: auto;
}
.roster {
  display: grid;
  gap: 1rem;
}
.student {
  background: white;
  border: 1px solid #c7d5ea;
  border-radius: 0.75rem;
  padding: 1rem;
  overflow-wrap: anywhere;
}
.student h2 { margin: 0; color: #153b73; }
@media (min-width: 40rem) {
  .roster { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
```

The expected reading order is Saturday roster, Kavya, Enrolled in Python, Rohan, Enrolled in SQL. Resize the browser to a narrow viewport. The source order remains the same while the layout changes. Change the first course to Django and confirm that the second card still reads SQL.

## Diagnose one broken connection at a time

Try each of the following changes independently. Restore the working version before starting another experiment. A project with several simultaneous errors can hide the cause of the first failure.

| Temporary edit | Evidence to inspect | Correction |
| --- | --- | --- |
| Change root to roster in HTML only | Error from the mount guard | Make the selector and ID agree |
| Misspell the card import path | Module resolution error | Compare the path with the actual filename |
| Import the default card with braces | Missing named export | Match the import to the export |
| Remove the stylesheet import | Correct text in plain browser styles | Restore the CSS import |
| Remove the course prop from one card | One incomplete label | Inspect that component's inputs |

The last case illustrates why an application can compile successfully and still display incomplete content. A missing property may evaluate to undefined. The surrounding paragraph still renders, leaving a partial sentence. Check the props supplied by the parent before debugging the card's CSS.

## Compare source assets with public files

An image used by a component can live in the source tree and be imported by that component. The build tool can then follow the reference when producing assets. A file placed in a public directory is useful when something else needs to request it by a stable public name. For a project served at the root, a public file named `timetable.pdf` would be requested as `/timetable.pdf`.

A roster deployed under a nested path needs a separate check. A leading slash starts at the origin root. A link that worked at the local root can point outside the deployed application. Inspect the final request URL in the browser and compare it with the actual location of the file. Include at least one asset in a migration test if the old project depended on public paths.

## Verify the production build

Run `npm run build` and inspect the generated HTML in the output directory. The script URL may now point to a generated asset. Start `npm run preview` and open the printed address. Use this console check in the preview page.

```javascript
const cards = [...document.querySelectorAll(".student")];
console.table(cards.map(card => ({
  name: card.querySelector("h2").textContent,
  course: card.querySelector("p").textContent
})));
console.assert(cards.length === 2);
console.assert(document.querySelectorAll("main").length === 1);
```

Expect two rows with the original names and course labels. A successful production build establishes that the configured build steps completed. This browser check also establishes that the intended page mounted and received the expected inputs.

**Interview follow-up. How would you move an existing roster from another starter?** First reproduce a minimal heading in a fresh entry point. Move the card and its styles next. Compare visible output before reconnecting requests, environment configuration and navigation. Keep each step small enough that a new failure identifies a short list of changed connections.

**Where should you add the next student?** For the current two-card demonstration another component instance belongs in App. For a real class list, store records in an array and render a card for each stable student ID. Keeping the page responsible for membership lets the card remain concerned with one student's presentation.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Project Setup with Vite** | The root is missing | Match the entry selector to the HTML mount point |
| [React, JSX and the Virtual DOM](/notes/python-full-stack/react-jsx-and-the-virtual-dom/) | A calculation changes data during render | Move the mutation into an explicit event |
| [React Functions and Classes](/notes/python-full-stack/react-functions-and-classes/) | A field resets on parent updates | Keep component definitions stable at module level |

## Interview question

**Why can migration break asset paths?**

Tooling may resolve public paths and environment variables differently. Check references before removing old scripts.

## Practice exercise

Create a StudentCard component in its own file and import it twice with different properties.

### Check your solution

The two instances should show different names from separate props while sharing the same component implementation. A change to the common markup should appear in both cards.

## Key takeaways

- Match the entry selector to the HTML mount point.
- A React application needs an HTML mount point, a JavaScript entry and a component tree.

**Next:** [React Functions and Classes](/notes/python-full-stack/react-functions-and-classes/).
