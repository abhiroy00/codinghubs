---
title: React useState and setState
description: Trace React useState and class setState with a classroom counter. Predict queued updates, preserve nested fields and test how a delayed callback sees state.
---
## The idea in one sentence

**State stores data across renders and a setter schedules a new render.**

## A practical example

Two rapid seat increments should add two even when React batches the updates.

**Study focus** — State management: useState, setState

Assume a React project with the named components and hooks imported.

```jsx
function Counter() {
 const [n, setN] = useState(0)
 function addPair() {
  setN(old => old + 1)
  setN(old => old + 1)
 }
 return <button onClick={addPair}>{n}</button>
 }
```

## How it works

The first click shows two. Each updater consumes the previous queued result. Two direct replacements using n plus one both compute one from the same snapshot.

### A closer look

Each render closes over its own state snapshot. Logging the current count immediately after a setter usually shows the prior value inside that handler. Log the calculated next value when debugging an event or inspect committed state through React tools. Avoid using an effect solely to keep a second derived total in sync.

## Why a second click appears to work when a second line fails

A classroom coordinator checks in learners. Sometimes two friends arrive together. The coordinator can press a single-person button twice or press a pair button once. Both actions should increase attendance by two. During testing, the single button works repeatedly while the pair button sometimes adds only one.

Start by identifying what the handler can read. When React calls a function component, the call receives the state values for that render. Its event handlers are functions created during that call. They can still read those values later when a user interacts with the screen. Asking React to change state does not reassign the local variable inside a running handler.

Consider a render in which the count is four. The expression `count + 1` evaluates to five. If you write that expression again in the same handler, the local count is still four. You have supplied two requests to replace the count with five. With two separate clicks, the second click can use the handler from a later render that already sees five.

## Work through the queue on paper

React can collect updates during an event and process them together. When the next value depends on a previous queued result, supply a function that describes how to calculate it. For the table below, each row starts independently at four.

| First request | Second request | Result after first | Final count |
| --- | --- | --- | --- |
| Replace with 5 | Replace with 5 | 5 | 5 |
| Add one | Add one | 5 | 6 |
| Replace with 8 | Add one | 8 | 9 |
| Add one | Replace with 8 | 5 | 8 |
| Double | Add one | 8 | 9 |
| Add one | Double | 5 | 10 |

The last two rows show why order matters. A function receives the current working value as React processes the queue. Doubling the original four and adding one gives nine. Adding one before doubling gives ten. An explicit replacement can also discard the result of an earlier calculation. This can be perfectly reasonable for a reset button that needs to restore a specific baseline.

A good habit is to name the updater parameter after what it represents. In a counter, `previousCount` tells a reader where the number comes from. In a form, `previousDraft` reminds the reader that several other fields may need to survive the edit.

## Build an attendance desk with two implementations

Save the following complete example in `src/App.jsx`. Both desks begin with four learners in room B2. The first desk deliberately includes a button that makes two identical replacement requests. The second desk demonstrates how a class preserves a top-level field when the update changes only the count.

```jsx
import { Component, useState } from "react";

function HookDesk() {
  const [desk, setDesk] = useState({ room: "B2", seats: 4 });

  function replaceTwice() {
    setDesk({ ...desk, seats: desk.seats + 1 });
    setDesk({ ...desk, seats: desk.seats + 1 });
  }

  function addPair() {
    setDesk(previous => ({ ...previous, seats: previous.seats + 1 }));
    setDesk(previous => ({ ...previous, seats: previous.seats + 1 }));
  }

  return (
    <section id="hook">
      <h2>Function desk</h2>
      <p role="status">{desk.room} / {desk.seats}</p>
      <button onClick={replaceTwice}>Replace twice</button>
      <button onClick={addPair}>Add pair</button>
      <button onClick={() => setDesk({ room: "B2", seats: 4 })}>
        Reset
      </button>
    </section>
  );
}

class ClassDesk extends Component {
  state = { room: "B2", seats: 4 };

  addPair = () => {
    this.setState(previous => ({ seats: previous.seats + 1 }));
    this.setState(previous => ({ seats: previous.seats + 1 }));
  };

  render() {
    return (
      <section id="class">
        <h2>Class desk</h2>
        <p role="status">{this.state.room} / {this.state.seats}</p>
        <button onClick={this.addPair}>Add pair</button>
        <button onClick={() => this.setState({ seats: 4 })}>Reset</button>
      </section>
    );
  }
}

export default function App() {
  return (
    <main>
      <h1>Attendance desk</h1>
      <HookDesk />
      <ClassDesk />
    </main>
  );
}
```

Start with the function desk. Press Replace twice. The result is B2 / 5. Press Reset and then Add pair. The result is B2 / 6. Press Add pair again and the count becomes eight. The class desk should remain at four throughout these actions. Each component owns a separate state value.

Now press Add pair on the class desk. The class displays six while the function desk still displays eight. Press the class reset. The count returns to four and the room remains B2. If the two desks were meant to display a shared real attendance total, their common parent would be a better place for the authoritative count. Keeping them independent here makes the comparison easier to observe.

## Compare object replacement with shallow merging

Look at the objects returned from the two updater functions. The function desk spreads the existing object and supplies a new seats field. Its setter accepts a complete next value for that state slot. Returning an object containing only seats would omit the room. React would then have no room value to display on the next render.

The class desk returns an object containing only seats. Class setState applies a shallow merge to the top-level state, so the existing room survives. That behaviour has a limit. If the room is an object with both a building and a number, replacing the room field replaces the entire nested object.

Try the following calculation in a separate console. It illustrates the copying work needed for a nested edit without requiring a working React component.

```javascript
const before = {
  room: { building: "Science", number: "B2" },
  seats: 4
};

const after = {
  ...before,
  room: { ...before.room, number: "B3" }
};

console.log(before.room.number, after.room.number);
console.log(after.room.building, after.seats);
console.log(before === after, before.room === after.room);
```

Expect B2 and B3, followed by Science and four. Both identity comparisons produce false. The outer object and the edited room each have a new identity. The original object still represents the earlier state. This lets code that captured the earlier object continue to read a consistent snapshot.

Try making only an outer copy and assigning to its existing room's number. The nested object would still be shared, so the original room changes too. An outer spread is sufficient for the attendance desk's flat data. The appropriate copying depth depends on where the edit occurs.

## Investigate a delayed callback

Suppose a coordinator schedules one late arrival and immediately adds a pair. Starting from four, the expected final count is seven. Add this helper inside HookDesk and connect it to a temporary button using `onClick={addLater}`.

```jsx
function addLater() {
  const scheduledAt = desk.seats;
  setTimeout(() => {
    console.log("Count when scheduled", scheduledAt);
    setDesk(previous => ({
      ...previous,
      seats: previous.seats + 1
    }));
  }, 3000);
}
```

Press Reset, schedule the delayed addition and press Add pair before the three seconds expire. The screen first shows six. The console later reports that the count was four when the callback was scheduled. The screen then reaches seven. The captured value answers a historical question. The updater answers what should happen to the working count when the delayed request is processed.

Replace the updater temporarily with `setDesk({ ...desk, seats: desk.seats + 1 })` inside the timer. Repeat the experiment. The delayed callback can now replace six with five because it uses the desk captured when four people were present. Timing makes this bug easy to overlook if each action is tested alone.

Consider what Reset should mean while a delayed action is pending. The example leaves the timer active. If the intended policy is to cancel pending arrivals, a reset must also cancel or invalidate that work. A functional updater solves the arithmetic dependency. It cannot decide the policy for an outstanding booking.

## Keep the updater predictable

An updater should calculate and return the next state from its input. Avoid sending a confirmation, writing a log entry to a permanent record or incrementing an external counter inside it. React may evaluate an updater again during development checks. A calculation that always returns the same answer for the same input is safe to evaluate more than once.

For ordinary production code a single update adding two is simpler than two successive additions of one. The paired calls in this exercise make queue behaviour observable. If the pair represents one indivisible action with a capacity limit, write a single calculation that checks whether both places fit before changing the count.

**Interview follow-up. Can you wait for the hook setter with await?** A hook setter does not provide a promise that resolves after the screen updates. For an immediate calculation, derive the needed value from the available input. For a test of the committed interface, wait for the expected visible text or control state.

**Which values belong in state?** The chosen room and current attendance are independent inputs. A label such as B2 / 6 is completely determined by them. Format that label during rendering so an update to either input automatically produces the correct text.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React useState and setState** | Two increments add only one | Pass updater functions into both setter calls |
| [React Props and Prop Validation](/notes/python-full-stack/react-props-and-prop-validation/) | A numeric addition joins strings | Validate incoming field types before rendering |
| [React Effects, Refs and Memo Hooks](/notes/python-full-stack/react-effects-refs-and-memo-hooks/) | Room changes leak subscriptions | Return cleanup for the exact acquired connection |

## Interview question

**How does class setState differ?**

Object updates merge shallowly into class state. A hook setter replaces its stored value.

## Practice exercise

Store seats and room in an object. Increment seats with a spread and verify the room survives.

### Check your solution

After two increments the seat count should rise by two while the room label remains unchanged. The previous state object should keep its original values.

## Key takeaways

- Pass updater functions into both setter calls.
- State stores data across renders and a setter schedules a new render.

**Next:** [React Effects, Refs and Memo Hooks](/notes/python-full-stack/react-effects-refs-and-memo-hooks/).
