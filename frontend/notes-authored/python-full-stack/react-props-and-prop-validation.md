---
title: React Props and Prop Validation
description: Validate React props with a TypeScript score badge and a runtime JSON parser. Compare missing, null and zero values and test invalid scores without losing valid rows.
---
## The idea in one sentence

**Props carry input from a parent to a child for a particular render.**

## A practical example

A reusable score badge receives a display label and a numeric result from a parent.

**Study focus** — Props: passing and validating with PropTypes

Assume a React project with the named components and hooks imported.

```jsx
function Score({ label, value = 0 }) {
 return <output>{label} {value + 1}</output>
}
<Score label="Next" value={7} />
```

## How it works

The output is Next 8. Passing the string seven as a digit would concatenate to 71. Validate incoming JSON before rendering. Legacy React projects may use PropTypes.number for development warnings.

### A closer look

When a parent sends an object, both parent and child can still reference the same nested data. Editing it inside the child creates hidden changes without asking React to render the parent. Send a callback with the requested new value. Let the owner update state and pass the revised value back through props.

## Decide what a score means before choosing a type

A student dashboard receives a quiz label and a score out of ten. The first submission has a score of zero. Another submission is waiting for evaluation. A third record contains a string because the exporting system wrote every column as text. If the dashboard presents all three as zero, a student cannot tell whether to revise, wait or report a data problem.

The opening example demonstrates how default parameters and addition work. For a real score badge we need a more precise rule. The label must contain readable text. A published score must be a whole number from zero through ten. A value of null means that marking is pending. A missing value indicates an incomplete record. The component should display the recorded score without adding a point.

Writing these rules down gives us a contract to test. The contract also tells us where a default would be misleading. A missing visual preference can reasonably use a default colour. A missing assessment result should never become an invented grade.

## Inspect the values JSX passes to a child

Consider a tiny diagnostic component. Render these instances together in a fragment and compare the text. Each instance uses the same expression for its output.

```jsx
function Inspect({ value = 0 }) {
  return <p>{typeof value} / {String(value)} / {String(value + 1)}</p>;
}

function Examples() {
  return (
    <>
      <Inspect value={7} />
      <Inspect value="7" />
      <Inspect value={0} />
      <Inspect value={null} />
      <Inspect />
    </>
  );
}
```

| JSX input | Type inside the function | Value plus one |
| --- | --- | --- |
| Number seven | number | 8 |
| Quoted seven | string | 71 |
| Number zero | number | 1 |
| Explicit null | object | 1 |
| Omitted value | number after defaulting | 1 |

The final three cases produce the same arithmetic result for different reasons. Zero participates directly in addition. Null is converted during numeric addition. An omitted value triggers the default before the expression runs. A test that checks only the final arithmetic result would miss that distinction.

The historical result of applying `typeof` to null is the string object. Include an explicit null check before reading properties from an unknown object. An array also belongs to the broad object category. When the expected value is a record, consider whether an array should be accepted.

## Describe the internal contract with TypeScript

In a TypeScript React project, place the following in a file with the `.tsx` extension. These declarations describe what a checked caller may pass to the component.

```tsx
interface ScoreProps {
  readonly label: string;
  readonly value: number | null;
}

function ScoreBadge({ label, value }: ScoreProps) {
  const text = value === null ? "Awaiting review" : value + " / 10";
  return (
    <article>
      <h2>{label}</h2>
      <p>{text}</p>
    </article>
  );
}
```

A caller can pass a number or null. The properties are required, so omitting the value is a type error. With ordinary strict checking, passing the quoted string seven is also a type error. The readonly modifiers express that the child should consume the supplied values without assigning to the properties.

The number type includes values outside the allowed range. A literal of eleven still has the type number. A declaration also cannot inspect a network response after the program is running. A type assertion that labels a response as ScoreProps asks the checker to trust the programmer. It performs no range check on a real response.

## Validate each incoming record at runtime

The following JavaScript helper is suitable for the supplied JSX exercise. It returns a result with an explicit success flag. Valid results contain a cleaned record. Invalid results carry a short reason that the page can show beside the affected row.

```javascript
function readScore(input) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, issue: "Expected a score record" };
  }
  if (typeof input.label !== "string" || input.label.trim() === "") {
    return { ok: false, issue: "Missing quiz label" };
  }
  if (!Object.hasOwn(input, "value")) {
    return { ok: false, issue: "Missing score field" };
  }
  const value = input.value;
  if (value !== null &&
      (!Number.isInteger(value) || value < 0 || value > 10)) {
    return { ok: false, issue: "Expected a whole score from 0 to 10" };
  }
  return { ok: true, score: { label: input.label.trim(), value } };
}
```

The first guard handles a malformed record before the parser reads any fields. The next guard rejects whitespace-only labels. The own-property check distinguishes a missing field from an explicit pending value. The final guard accepts null as a special case and otherwise checks both the numeric format and the permitted range.

The helper returns a new object containing only the fields the badge uses. The source record might contain several additional properties. Passing the smaller object makes the relationship between the parser and the component easy to inspect. Trimming the label inside the new object also leaves the original response available for debugging.

Consider the tempting shortcut `Number(input.value)`. It would convert the quoted seven into a number, but it would also convert null and an empty string into zero. If an older data source genuinely requires string conversion, define its accepted text format separately and test that conversion before passing the resulting record into this parser.

## Build a dashboard that preserves valid rows

For a runnable JavaScript version, keep the readScore helper above in `src/App.jsx` and append this block. Use this plain JSX badge in the JavaScript project. The typed alternative belongs in a TypeScript project.

```jsx
function ScoreBadge({ label, value }) {
  const text = value === null ? "Awaiting review" : value + " / 10";
  return (
    <article>
      <h2>{label}</h2>
      <p>{text}</p>
    </article>
  );
}

const samples = [
  { id: "a", data: { label: " Python ", value: 0 } },
  { id: "b", data: { label: "SQL", value: null } },
  { id: "c", data: { label: "CSS", value: "7" } },
  { id: "d", data: { label: "React", value: 10 } },
  { id: "e", data: { label: "Django" } }
];

export default function App() {
  return (
    <main>
      <h1>Quiz results</h1>
      {samples.map(row => {
        const result = readScore(row.data);
        if (!result.ok) {
          return <p key={row.id}>Record {row.id}: {result.issue}</p>;
        }
        return <ScoreBadge key={row.id} {...result.score} />;
      })}
    </main>
  );
}
```

The wrapper supplies stable IDs independently of the score data. That lets the page identify an invalid row even when the row has no usable label. The spread expression passes the cleaned label and value as individual props. The key helps React match siblings between renders. If a badge needs to display the record ID, pass it under a separate prop name.

Run the project. Python should show 0 / 10, SQL should show Awaiting review and React should show 10 / 10. Record c should explain the number requirement. Record e should report the missing field. The two invalid records should leave the three meaningful results visible.

## Test the boundaries independently of the display

Use a small table of inputs to exercise the helper. Put these checks after the helper in a practice module. A failed assertion identifies the case that needs attention.

```javascript
const cases = [
  [null, false],
  [[], false],
  [{ label: "  ", value: 2 }, false],
  [{ label: "Quiz", value: -1 }, false],
  [{ label: "Quiz", value: 0 }, true],
  [{ label: "Quiz", value: 2.5 }, false],
  [{ label: "Quiz", value: 10 }, true],
  [{ label: "Quiz", value: 11 }, false],
  [{ label: "Quiz", value: null }, true],
  [{ label: "Quiz", value: "7" }, false],
  [{ label: "Quiz" }, false]
];

for (const [input, expected] of cases) {
  console.assert(readScore(input).ok === expected, input);
}
```

A success flag alone cannot prove that the cleaned data is correct. Add a separate check that a padded label becomes the expected name and that zero remains zero. Then test the component's wording for the pending case. These checks cover the input contract, transformation and presentation separately.

**Interview follow-up. Should the badge repeat every parser check?** If the application consistently converts external data at a well-defined boundary, the badge can focus on displaying the validated values. Other callers must honour the same contract. For a shared component library, document that contract and provide examples of the supported states.

**Why avoid a truthiness check for the score?** Both zero and null are falsy. A conditional that treats every falsy score as pending would hide a genuine published result. Compare with null explicitly when that is the value chosen to represent pending review.

**How would you handle a response that contains no list at all?** Validate the surrounding collection before mapping over it. A missing collection needs a page-level explanation. An individual invalid record can be handled alongside its valid neighbours. The level at which a problem occurs determines how much of the page can still be shown.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Props and Prop Validation** | A numeric addition joins strings | Validate incoming field types before rendering |
| [React Functions and Classes](/notes/python-full-stack/react-functions-and-classes/) | A field resets on parent updates | Keep component definitions stable at module level |
| [React useState and setState](/notes/python-full-stack/react-usestate-and-setstate/) | Two increments add only one | Pass updater functions into both setter calls |

## Interview question

**When does a default apply?**

An omitted or undefined value uses the default. Explicit null is preserved.

## Practice exercise

Describe the props with a TypeScript interface and reject a string value at the network boundary.

### Check your solution

A numeric seven gives eight. A quoted digit must be rejected or parsed at the boundary before reaching the component, avoiding the accidental concatenation 71.

## Key takeaways

- Validate incoming field types before rendering.
- Props carry input from a parent to a child for a particular render.

**Next:** [React useState and setState](/notes/python-full-stack/react-usestate-and-setstate/).
