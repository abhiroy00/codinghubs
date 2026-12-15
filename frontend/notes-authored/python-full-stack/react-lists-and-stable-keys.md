---
title: React Lists and Stable Keys
description: Keys tell React which sibling corresponds to an item across insertions, removals and reordering. Typed feedback moves to a different learner after sorting the roster.
---
## The idea in one sentence

**Keys tell React which sibling corresponds to an item across insertions, removals and reordering.**

## A practical example

Typed feedback moves to a different learner after sorting the roster.

**Study focus** — Lists and keys: rendering arrays,.map()

Assume a React project with the named components and hooks imported.

```jsx
function Roster({ students }) {
 return students.map(s => <label key={s.id}>
  {s.name}<input defaultValue="" />
 </label>)
}
```

## How it works

A key based on the persistent learner ID keeps each uncontrolled input with its learner. Index keys would track positions instead. The key belongs on the outermost mapped element.

### A closer look

A freshly generated random key causes a component to be replaced at every render. Focus can disappear and unfinished edits can reset. Generate identifiers when records are created and keep them stable across ordinary changes. A deliberate key change is useful when a form should reset completely because it now belongs to a different learner.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Lists and Stable Keys** | Edits move after sorting | Key each row by a persistent record identifier |
| [React Event Handlers](/notes/python-full-stack/react-event-handlers/) | A handler runs on render | Pass a callback instead of calling it immediately |
| [React Conditional Rendering](/notes/python-full-stack/react-conditional-rendering/) | An empty list displays zero | Use a boolean condition before logical AND |

## Interview question

**Can the child read props.key?**

React handles it separately. Pass an explicit studentId when the component needs it.

## Practice exercise

Type two comments, reverse the list and compare stable IDs with array positions.

### Check your solution

With ID keys both comments stay attached to their learners after reversal. With positional keys the text can remain at its old position beside a different learner.

## Key takeaways

- Key each row by a persistent record identifier.
- Keys tell React which sibling corresponds to an item across insertions, removals and reordering.

## Module revision

From [React Context API](/notes/python-full-stack/react-context-api/)

**Why can a provider cause extra renders?**

A newly allocated object changes identity even when its fields appear equal.

**Next:** [React Conditional Rendering](/notes/python-full-stack/react-conditional-rendering/).
