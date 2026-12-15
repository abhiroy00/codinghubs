---
title: CSS Variables and Motion
description: Use CSS custom properties, transitions and keyframes to build a save button. Test inherited values, reduced motion and success or failure feedback in Chrome.
---
## The idea in one sentence

**Custom properties carry reusable values while transitions interpolate changes and animations follow keyframes.**

## A practical example

A save button should acknowledge completion without distracting motion.

**Study focus** — CSS variables, transitions, and animations

Use a practice page and the browser developer tools.

```css
.save { --accent: #153b73; color: var(--accent) }
.save.done { --accent: #067647 }
@media (prefers-reduced-motion: no-preference) {
 .save { transition: color 180ms ease }
}
```

## How it works

Adding done resolves a new colour. The transition applies to color, the computed property that actually changes. Users requesting reduced motion see the final colour immediately.

### A closer look

A transition needs an old computed value and a new value that can be interpolated. Changing display from none to block alone will not create an ordinary fade. Coordinate visibility with focus and pointer behaviour so invisible controls cannot be activated unexpectedly. Keep feedback visible after movement stops and preserve an immediate equivalent for users who disable animation.

## Separate the saved value from its appearance

Imagine that a learner writes a short revision note and presses Save. The interface can show a pending message immediately. A moment later the operation can succeed or fail. A green check mark that appears before confirmation would make a promise the application cannot yet keep. Decide which information must remain visible after every transition has ended.

For this lab we will simulate a save in browser memory. A checkbox lets us reproduce failure without disconnecting the computer. Reloading clears the saved value. This limitation is useful because we can concentrate on the relationship between the data, the visible message and the motion.

| State | Visible message | Save action |
| --- | --- | --- |
| Initial | Ready to edit | Available |
| Edited | Unsaved changes | Available |
| Pending | Saving… | Temporarily unavailable |
| Complete | Saved in this tab | Available |
| Failed | Save failed. Try again. | Available |

The same words should appear whether the user sees an animation or has requested less motion. Feedback should also survive a switch to a different tab. A learner who returns after thirty seconds needs to know the outcome without having seen the moment it changed.

## Create a small revision editor

Save the markup in an HTML document. Put the CSS blocks below in a style element and the JavaScript after the form. The label describes the editable value. The separate status region exists before any message changes, so assistive technology has a place to observe updates.

```html
<form class="editor" data-state="ready">
  <label for="revision">Revision note</label>
  <textarea id="revision" required rows="4"></textarea>
  <label>
    <input type="checkbox" id="fail">
    Simulate a failed save
  </label>
  <button class="save" type="submit">Save note</button>
  <p role="status">
    <span class="mark" aria-hidden="true">✓</span>
    <span id="message">Ready to edit</span>
  </p>
</form>
```

```css
:root {
  --brand: #153b73;
  --success: #067647;
  --error: #a11b27;
  --short-duration: 180ms;
}
.editor {
  --accent: var(--brand);
  display: grid;
  gap: 0.875rem;
  max-width: 30rem;
  margin: 2rem auto;
  font: 1rem/1.5 system-ui;
}
.editor[data-state="done"] { --accent: var(--success); }
.editor[data-state="error"] { --accent: var(--error); }
.editor textarea {
  box-sizing: border-box;
  width: 100%;
  font: inherit;
  padding: 0.75rem;
}
.editor .save {
  padding: 0.625rem 1rem;
  font: inherit;
  color: white;
  background-color: var(--accent, navy);
  border: 2px solid var(--accent, navy);
  border-radius: 0.5rem;
}
.editor [role="status"] {
  margin: 0;
  color: var(--accent);
}
.mark {
  display: inline-block;
  visibility: hidden;
}
.editor[data-state="done"] .mark { visibility: visible; }
```

Use this stylesheet on a fresh page. In the opening example the button defines its own accent. If you keep that declaration on the button, it will supply a local value instead of inheriting the form's accent. A rule on an ancestor can be highly specific and still fail to affect a child that has its own declaration for the same custom property.

The check mark keeps its place in the line even while hidden. This prevents the status text from jumping sideways as the symbol appears. The mark is decorative because the words already explain the outcome. If you remove the mark completely, the success message should still be understandable.

## Connect the form to a predictable operation

```javascript
const editor = document.querySelector(".editor");
const note = document.querySelector("#revision");
const fail = document.querySelector("#fail");
const button = editor.querySelector(".save");
const message = document.querySelector("#message");
let savedNote = "";

function show(state, text) {
  editor.dataset.state = state;
  message.textContent = text;
}

note.addEventListener("input", () => {
  show("edited", "Unsaved changes");
});

editor.addEventListener("submit", event => {
  event.preventDefault();
  if (button.disabled) return;
  const candidate = note.value;
  const shouldFail = fail.checked;
  button.disabled = true;
  note.readOnly = true;
  fail.disabled = true;
  show("pending", "Saving…");

  setTimeout(() => {
    if (shouldFail) {
      show("error", "Save failed. Try again.");
    } else {
      savedNote = candidate;
      show("done", "Saved in this tab");
    }
    button.disabled = false;
    note.readOnly = false;
    fail.disabled = false;
  }, 600);
});
```

Enter “Review dictionary keys” and submit. After the simulated delay, inspect `savedNote` in the console. Now append “and values”, select the failure checkbox and submit again. The text area retains the longer draft. The variable still contains the shorter successful version. Clear the checkbox and retry. Only the successful branch replaces the previous value.

The delay belongs to the simulated operation. You could replace it with an asynchronous request and keep the rendering function. The example temporarily makes the note read-only so that the learner cannot change the draft while an earlier version is being saved. A more advanced editor that permits typing during a save would need to distinguish the submitted version from the newest draft.

## Trace a custom property through the component

Select the form in the Elements panel. Change the data attribute manually from `ready` to `done`. The success rule now supplies the accent on the form. The button and status text inherit the result. You have changed the presentation without saving any data. Reload before the next experiment to restore a consistent state.

Try changing `--success` on the root to a different colour. Then declare `--success` directly on the editor. The local value is available when the editor computes its accent. Finally move that declaration down to the button. The editor has already resolved its own accent using the value available on the editor, so a new success value on the descendant will not retroactively change the inherited accent.

**What does the fallback protect against?** Temporarily replace the background declaration with `background-color: var(--missing, navy)`. Since the referenced property is absent, navy supplies the value. Next set `--missing: 24px` on the button. The custom property exists, so the browser substitutes the length. A length cannot serve as a background colour. The declaration becomes invalid at computed-value time and the non-inherited background colour takes its initial transparent value in this example. The fallback does not validate the substituted value against every consuming property.

## Add two kinds of motion

```css
@keyframes acknowledge {
  0%   { transform: scale(0.85); }
  65%  { transform: scale(1.15); }
  100% { transform: scale(1); }
}
@media (prefers-reduced-motion: no-preference) {
  .editor .save {
    transition:
      background-color var(--short-duration) ease,
      border-color var(--short-duration) ease;
  }
  .editor[data-state="done"] .mark {
    animation: acknowledge 240ms ease-out 1;
  }
}
```

A transition connects the previous and next computed colours. Placing it on the button's normal rule makes it available when the editor enters success and when editing begins again. The browser can interpolate the colour properties that consume the accent. An ordinary unregistered custom property itself does not provide a continuous colour interpolation.

The check mark has a different requirement. It should briefly grow beyond its resting size and then settle. Keyframes give us an intermediate point for that overshoot. Scaling a transform changes how the symbol is painted while keeping its allocated line space. After the animation ends the ordinary visible mark remains at its natural size.

The final argument of the animation shorthand limits the sequence to one iteration. If a save is repeated, the pending state removes the success selector before the next confirmation. This gives the next successful operation a fresh opportunity to start the animation. Assigning the identical success state repeatedly without leaving it would generally leave the current animation unchanged.

## Verify the behaviour without relying on sight alone

Open Chrome's Rendering panel and emulate reduced motion. Repeat a successful save. The check mark should become visible immediately upon confirmation. The simulated wait remains because it models the operation itself. Inspect the following values after success.

```javascript
const mark = document.querySelector(".mark");
console.table({
  result: editor.dataset.state,
  label: message.textContent,
  animation: getComputedStyle(mark).animationName,
  duration: getComputedStyle(button).transitionDuration,
  visible: getComputedStyle(mark).visibility
});
```

Under reduced motion expect `done`, the success message, `none`, `0s` and `visible`. Restore the ordinary preference and submit again. The animation name should be `acknowledge` and the button durations should each be 0.18 seconds. The animation name can remain in computed styles after playback has finished. To inspect actual progress, slow playback in the Animations panel and trigger a new save.

**Interview follow-up. Why avoid enabling the button in an animation-end handler?** The reduced-motion branch has no animation to complete. An interrupted animation can also end without the expected completion event. Restore the controls when the operation settles. The interface then remains usable even if the entire motion stylesheet disappears.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **CSS Variables and Motion** | Feedback vanishes without motion | Retain an explicit status label after transitions |
| [Mobile First Media Queries](/notes/python-full-stack/mobile-first-media-queries/) | Zoom hides the submit button | Reflow controls and contain overflow within wide content |
| [Bootstrap Grid and Utilities](/notes/python-full-stack/bootstrap-grid-and-utilities/) | Columns ignore the expected breakpoint | Verify loaded CSS and the surrounding row |

## Interview question

**When use keyframes?**

A multi-stage sequence can define intermediate states without another class change.

## Practice exercise

Add visible Saved text and a single short keyframe animation. Verify the text remains meaningful with animation disabled.

### Check your solution

The final label should communicate success with both animation enabled and disabled. Replaying the transition must not change whether the underlying save actually succeeded.

## Key takeaways

- Retain an explicit status label after transitions.
- Custom properties carry reusable values while transitions interpolate changes and animations follow keyframes.

**Next:** [Bootstrap Grid and Utilities](/notes/python-full-stack/bootstrap-grid-and-utilities/).
