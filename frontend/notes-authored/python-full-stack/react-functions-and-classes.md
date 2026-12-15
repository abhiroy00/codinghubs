---
title: React Functions and Classes
description: Compare React function and class components in a working greeting dashboard. Share formatting logic, preserve input state and plan a tested component migration.
---
## The idea in one sentence

**A component encapsulates a repeatable part of the interface behind a props contract.**

## A practical example

A legacy dashboard has class-based greeting cards alongside newer function components.

**Study focus** — Components: functional vs class components

Assume a React project with the named components and hooks imported.

```jsx
function Hello({ name }) { return <p>Hello {name}</p> }
class Welcome extends React.Component {
 render() { return <p>Hello {this.props.name}</p> }
}
```

## How it works

With React imported and the same name both produce the same greeting. Functions receive arguments directly and classes access an instance. Keep render calculations free of writes.

### A closer look

The capital letter in a JSX component name matters. A lowercase tag is interpreted as a built-in or custom HTML element and will not invoke your local function in the usual way. Declare reusable components at module scope. Defining a component inside another component can change its identity on every render and reset child state.

## Compare two implementations of one requirement

An existing student dashboard has a greeting written as a class. A new sidebar uses a function to greet the same student. Someone reports that the sidebar says “Hello Student” while the dashboard displays an empty space after Hello. Both components receive the same name. The disagreement comes from how they handle blank input.

Before converting anything, define the behaviour the student should see. A name with spaces on either side should be trimmed. A name containing only spaces should fall back to Student. Missing data should produce the same fallback. A name containing internal spaces should retain them. Both greetings should change when the parent receives a new name.

Those requirements say nothing about classes or functions. That is useful. We can run the same examples against both implementations and decide whether a change preserves the behaviour. A component's public contract includes the inputs it accepts and the outputs and interactions a caller can rely on.

## Write the shared calculation first

```javascript
function greetingFor(name) {
  const clean = typeof name === "string" ? name.trim() : "";
  return "Hello " + (clean || "Student");
}

console.log(greetingFor("  Mira Shah  "));
console.log(greetingFor("   "));
console.log(greetingFor(undefined));
console.log(greetingFor(42));
```

Expect Hello Mira Shah followed by Hello Student three times. The type check prevents a call to trim on a value that lacks that method. The fallback applies after trimming, so a string containing spaces becomes empty before the choice is made.

The function returns a string and reads only its argument. It can be called repeatedly with the same input and yield the same result. Keeping the formatting rule outside React lets you test its edge cases without creating an element or opening a browser. It also gives the two renderers one place to get the wording.

Consider the difference between trimming and normalising every space. A name such as “Ana Maria” contains an intentional internal space. A blanket removal of whitespace would join the two words. Agree on the smallest transformation that matches the display requirement before changing user-provided text.

## Put both renderers on the same page

Replace `src/App.jsx` in the practice project with this complete example. The parent owns the editable name. Both children receive that value on every render. Each child also contains a separate draft field so we can observe whether it survives a parent update.

```jsx
import { Component, useState } from "react";

function greetingFor(name) {
  const clean = typeof name === "string" ? name.trim() : "";
  return "Hello " + (clean || "Student");
}

function FunctionGreeting({ name }) {
  return (
    <section>
      <h2>Function greeting</h2>
      <p>{greetingFor(name)}</p>
      <label>Sidebar draft <input name="sidebar" /></label>
    </section>
  );
}

class ClassGreeting extends Component {
  render() {
    return (
      <section>
        <h2>Class greeting</h2>
        <p>{greetingFor(this.props.name)}</p>
        <label>Dashboard draft <input name="dashboard" /></label>
      </section>
    );
  }
}

export default function App() {
  const [name, setName] = useState("Mira Shah");
  return (
    <main>
      <h1>Greeting comparison</h1>
      <label>
        Display name
        <input
          name="display"
          value={name}
          onChange={event => setName(event.target.value)}
        />
      </label>
      <FunctionGreeting name={name} />
      <ClassGreeting name={name} />
    </main>
  );
}
```

The parent uses a controlled input. Its value comes from React state, and the change handler requests a new value when the user types. The two draft inputs have no value prop. The browser keeps their current values while their elements remain mounted. This combination lets us observe two kinds of memory on the same page.

At initial load both paragraphs should read Hello Mira Shah. Type a different draft into each section. Now replace the display name with a few spaces. Both paragraphs should switch to Hello Student. Both drafts should retain the text you typed. The parent has recalculated its description while the child components remain in their original positions.

## Trace how each child receives props

The parent writes the same attribute on both component instances. In the function, parameter destructuring extracts the name property from the props object. You could write `function FunctionGreeting(props)` and read `props.name` inside the body. The two styles describe the same input.

The class extends the Component base and supplies a render method. React manages the instance and makes the current props available through `this.props`. Each time the method runs it should calculate the appropriate description from the current values. There is no need for a constructor simply to access the name.

| Question | Function implementation | Class implementation |
| --- | --- | --- |
| Where is the input read? | Parameter or props object | this.props |
| Where does the JSX come from? | Function return | Return from render |
| How can local state be declared? | A state hook | Instance state |
| How is a state change requested? | Setter returned by a hook | this.setState |
| Where does the formatting rule live? | Shared helper | Same shared helper |

A function component's local variable is created during that call. A class instance can retain fields between calls to its render method. Assigning to an arbitrary instance field does not by itself inform React that the display needs an update. When the screen depends on a changing value, use a state mechanism or a value supplied by the parent.

## Investigate an unexpected draft reset

Move the entire FunctionGreeting definition inside App, immediately after the state declaration. Leave the JSX usage in the same place. Save the file and begin the experiment from a fresh page so a development reload cannot confuse the observation.

1. Enter “Keep this” in the sidebar draft.
2. Enter “Compare me” in the dashboard draft.
3. Add one character to the display name.
4. Compare the two greetings and the contents of both draft fields.

The sidebar draft can disappear because the parent creates a different function object every time it runs. React encounters a different component type at that position and replaces the old subtree. The class definition remains at module scope and continues to identify the same type. Its draft survives. Move the function back to module scope and repeat the test.

This result has a practical consequence. A helper that simply returns a formatted string may be called during rendering without introducing a new component identity. A function that is used as a JSX component type participates in how React matches the tree. Giving that definition a stable location helps preserve the UI underneath it.

## Avoid copying a name into state

A tempting class implementation stores the incoming value in an instance state field during initialisation. The first greeting looks correct. Later the parent changes the name, yet the child continues to display its initial copy. The component now has two possible answers to the question “What name should I show?”

The working example reads directly from props because the child never edits the name independently. A profile editor with a Save and Cancel workflow has a different requirement. A draft may intentionally diverge from the saved value. In that case give the two values clear names and decide what should happen when the parent selects another student.

The same mistake can occur in a function that passes the name into `useState` as its initial value. A new prop does not automatically reinitialise an existing state slot. Changing the component syntax alone cannot correct a confused ownership decision.

## Plan a small migration with observable checkpoints

Suppose you need to retire the class while preserving the dashboard. Keep its public name and input unchanged for the first edit. Replace only the class declaration with this function. Leave the existing caller and the shared helper in place.

```jsx
function ClassGreeting({ name }) {
  return (
    <section>
      <h2>Class greeting</h2>
      <p>{greetingFor(name)}</p>
      <label>Dashboard draft <input name="dashboard" /></label>
    </section>
  );
}
```

This temporary name preserves the caller during the exercise. Once behaviour is verified, rename the component and heading to reflect their role in the product, such as DashboardGreeting. Remove the unused Component import. Rebuild and test in a fresh session. Replacing the component type during a live edit can itself reset local state, so compare the interaction sequences before and after the change.

| Test input | Expected text in both sections |
| --- | --- |
| Mira Shah | Hello Mira Shah |
| Leading and trailing spaces around Jai | Hello Jai |
| Three spaces | Hello Student |
| Empty string | Hello Student |
| A second valid name after clearing | Greeting uses the new name |

**Interview follow-up. Can a function component provide a hook value to a class?** Yes. A function can read a value with a hook and pass that result to a child class as a prop. The class continues to consume its ordinary input. This allows one part of a dashboard to adopt shared hook logic while older components remain in place.

**Which component should request a profile change?** Here the parent owns the name and provides the input, so it requests the update. If a child later needs an edit action, the parent can pass a callback. That gives both greeting components the same updated value on the next render without requiring either child to modify its props.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Functions and Classes** | A field resets on parent updates | Keep component definitions stable at module level |
| [React Project Setup with Vite](/notes/python-full-stack/react-project-setup-with-vite/) | The root is missing | Match the entry selector to the HTML mount point |
| [React Props and Prop Validation](/notes/python-full-stack/react-props-and-prop-validation/) | A numeric addition joins strings | Validate incoming field types before rendering |

## Interview question

**Can a class call a hook?**

Hooks belong in function components or custom hooks. A function wrapper can pass the result into older classes.

## Practice exercise

Render both greetings side by side and extract a common formatting function for blank names.

### Check your solution

Both implementations must produce the same greeting for the same input. Test an empty name explicitly so the shared fallback is exercised by both branches.

## Key takeaways

- Keep component definitions stable at module level.
- A component encapsulates a repeatable part of the interface behind a props contract.

**Next:** [React Props and Prop Validation](/notes/python-full-stack/react-props-and-prop-validation/).
