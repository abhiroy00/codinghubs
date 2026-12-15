---
title: npm and Vite Basics
description: Create a small Vite lesson tracker, trace HTML and JavaScript imports, compare npm install with npm ci and verify a production build in a local preview.
---
## The idea in one sentence

**npm manages project dependencies while Vite serves source modules during development and bundles production assets.**

## A practical example

Two classmates see different builds because their installed dependencies differ.

**Study focus** — Introduction to npm and bundlers (Vite basics)

Use a practice page and the browser developer tools.

```bash
npm create vite@latest course-ui -- --template vanilla
cd course-ui
npm install
npm run build
```

## How it works

Scaffolding creates a package manifest and entry files. Installation resolves dependencies and records a lockfile. Build emits browser assets in dist under default settings.

### A closer look

A dependency imported by application code may become part of the browser bundle. A development tool can still influence the final result even when it runs only during compilation. Inspect scripts before installing an unfamiliar project. Keep credentials out of client configuration because values supplied to the browser are visible to the people loading the application.

## Identify the moving parts of a small project

Two students exchange a working lesson tracker. One sends only the JavaScript file. The other opens it directly and sees an import error. When they exchange the whole folder, the transfer takes much longer than expected because thousands of installed dependency files travel with the source. What would a useful handoff contain?

A typical project describes its dependencies in a package manifest. A lockfile records the resolved dependency tree that the package manager can install. Source files describe the page and its behaviour. A development server makes those files available during editing. A build produces a separate set of files intended to be served to visitors. Knowing which role each file plays helps you decide what belongs in version control and what a teammate can regenerate.

This exercise uses a small vanilla JavaScript application so the path from HTML to the final output stays visible. The starter command above requests a template whose sample files can change over time. The rest of the exercise supplies its own entry files. Work in a new practice directory so the file replacements affect only the exercise.

## Establish a baseline before editing

Open a terminal in the directory containing the generated `package.json`. Record the runtime and package manager versions alongside the scripts and installed Vite version.

```bash
node --version
npm --version
npm run
npm ls vite --depth=0
```

The first two commands help compare machines when one student can run the project and another cannot. The third lists the scripts available in this particular package. The final command inspects the installed top-level dependency. If the installation reported an unsupported runtime, resolve that mismatch before investigating application code.

Open the scripts section of the manifest. In a basic practice project it can look like this fragment. Keep the rest of the generated manifest, including its dependency declarations.

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

When you run `npm run build`, npm finds the named script and makes local package executables available while running it. A different project can use the same script name to perform additional type checks or generate content first. Read the script value before assuming what a familiar command will do.

## Build a three-file lesson tracker

Use the following HTML as the practice project's `index.html`. Place the two JavaScript files in a folder called `src`. The heading and button should appear even before the script runs. The output starts with a diagnostic message that will disappear when initialisation succeeds.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lesson tracker</title>
</head>
<body>
  <main>
    <h1>Frontend practice</h1>
    <p role="status" id="progress">Waiting for the tracker</p>
    <button id="finish" type="button">Complete next lesson</button>
  </main>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

Save this calculation in `src/progress.js`. It takes a completed count and a total. A separate function makes the rounding behaviour easy to check without clicking a button.

```javascript
export function describeProgress(done, total) {
  if (total === 0) return "No lessons assigned";
  const percent = Math.round(100 * done / total);
  return done + " of " + total + " complete (" + percent + "%)";
}
```

Save the interaction code in `src/main.js`. The named import must match the exported name exactly. The relative path starts from the directory of the importing module.

```javascript
import { describeProgress } from "./progress.js";

const lessons = ["HTML", "CSS", "JavaScript"];
const output = document.querySelector("#progress");
const finish = document.querySelector("#finish");
let completed = 0;

function render() {
  output.textContent = describeProgress(completed, lessons.length);
  finish.disabled = completed >= lessons.length;
}

finish.addEventListener("click", () => {
  if (completed < lessons.length) completed += 1;
  render();
});

render();
```

Start the development script with `npm run dev`. Keep that terminal open and use the local address it prints. Opening the HTML from the filesystem changes how the absolute source path is resolved and bypasses the project's server. If the printed port differs from a classmate's port, use the one associated with your running process.

| Interaction | Expected status | Button |
| --- | --- | --- |
| Initial page | 0 of 3 complete (0%) | Enabled |
| First activation | 1 of 3 complete (33%) | Enabled |
| Second activation | 2 of 3 complete (67%) | Enabled |
| Third activation | 3 of 3 complete (100%) | Disabled |
| Reload | 0 of 3 complete (0%) | Enabled |

The reload resets the count because it lives in a module variable. The development server has no responsibility for remembering learner progress. If an edit triggers a full page reload, the same reset can occur. A production application that tracks completion across devices would need a separate persistence mechanism.

## Trace the module graph

Open the Network panel and reload the development page. Find the document request, then locate the request for main.js. That file imports progress.js. Follow the initiator information to see how the browser reached the calculation module. Other development requests may appear alongside your own files. Concentrate on the three files you wrote.

Change the heading in the HTML and save. Confirm that you are observing the correct running project. Then deliberately change the named import to `describeProgression` while leaving the export untouched. The module cannot supply that name. Read the first relevant browser error and inspect the output paragraph. The original waiting message remains because the interaction module could not initialise.

Restore the correct name. Try a second failure by changing only the button ID in the HTML. This time the import succeeds, but the selector returns null. The error appears when the script tries to register a listener. These experiments produce a similar visible symptom at different stages. The console helps distinguish module loading from DOM setup.

## Compare development with production output

Restore the working files and open another terminal in the same package directory.

```bash
npm run build
npm run preview
```

Inspect the generated `dist/index.html` and the asset directory it references. In a standard build you may see a generated JavaScript filename containing a hash. Follow the actual path in the output document. The two source modules can be combined into a single output file. A browser loading the preview therefore need not request a separate file named progress.js.

Visit the preview address and repeat the four functional checks from the table. The generated file names can change while the visible behaviour remains identical. Edit the source heading again while the preview is running. The existing production output still represents the earlier build. Run the build again and refresh the preview to compare the updated result.

An output file is a poor place to make a permanent correction. The next build can replace it. Fix the source or the configuration responsible for generating the file, then verify that a fresh build contains the correction.

## Hand off a reproducible exercise

| File or directory | Role in the handoff |
| --- | --- |
| package.json | Declares scripts and dependency requirements |
| package-lock.json | Records resolved dependencies for npm |
| index.html and src | Contain the editable exercise |
| node_modules | Local installation that can be recreated |
| dist | Generated output for preview or hosting |

Use `npm install` when intentionally adding a dependency and review the related manifest and lockfile changes together. For a clean reproduction in a separate checkout with a matching lockfile, `npm ci` installs the locked tree and reports a mismatch instead of silently updating the lockfile. It removes an existing installation in that project first, so conduct the exercise in the intended practice directory.

A useful handoff test is to copy the source, manifest and lockfile into an empty practice folder, run the clean install and build, then repeat the button checks in preview. Record the runtime versions if the result differs between machines. A matching lockfile cannot make two different runtime environments identical.

## Interview discussion

**Why can development work while a hosted page shows only the heading?** Inspect the generated script URL in the deployed HTML. A site served under a nested path may need a corresponding asset base. Check the requested URL and response content before changing the rendering code. A missing script and an HTML fallback returned for a script request need different fixes.

**How would you check a progress calculation independently?** Import the pure helper and exercise zero assigned lessons, one completion out of three and three completions out of three. Then test that the page passes the correct arguments and disables the button. This separates a rounding defect from an event handling defect.

**What does a successful build prove?** It establishes that the configured build steps completed for the supplied source. A misspelled DOM selector can still reach a browser and fail during interaction. That is why this exercise finishes with a preview test that activates the control through its full sequence.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **npm and Vite Basics** | CI uses different packages | Commit the lockfile and install from it |
| [Fetch GET and POST Requests](/notes/python-full-stack/fetch-get-and-post-requests/) | A 404 appears as success | Check response.ok before reporting success |
| [Client and Server Validation](/notes/python-full-stack/client-and-server-validation/) | The form accepts a full batch | Recheck capacity during the server transaction |

## Interview question

**When should CI use npm ci?**

A committed matching lockfile lets CI install a clean dependency tree and detect manifest drift.

## Practice exercise

Trace index.html to the JavaScript entry. Change a heading, run the dev server and compare the production filenames.

### Check your solution

The source entry remains a readable module during development. A normal production build emits optimised files referenced by the built HTML and often includes content hashes in asset names.

## Key takeaways

- Commit the lockfile and install from it.
- npm manages project dependencies while Vite serves source modules during development and bundles production assets.

**Next:** [Client and Server Validation](/notes/python-full-stack/client-and-server-validation/).
