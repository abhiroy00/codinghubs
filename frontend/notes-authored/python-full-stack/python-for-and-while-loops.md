---
title: Python for and while Loops
description: Learn Python for and while loops with an attendance scanner. Trace range, enumerate, break, continue, pass and loop else, then test retry limits and duplicates.
---
## The idea in one sentence

**A for loop consumes an iterable while a while loop repeats as long as its condition remains true.**

## A practical example

A scanner sends empty lines, valid badge IDs and an END marker. Ignore noise and stop before processing anything after the marker.

**Study focus** — `Loops: for, while, break, continue, pass`

Use Python 3.11 or later in a local practice environment.

```python
badges = []
for line in ["", "R4", "END", "R9"]:
    if not line:
        continue
    if line == "END":
        break
    badges.append(line)
print(badges)
```

## How it works

Only R4 survives. Continue returns to the next iteration. Break terminates the loop. A pass statement does nothing and execution would fall through to append.

### A closer look

A loop can have an else block. It runs after ordinary exhaustion, including when the input starts empty, and is skipped when break exits the loop. For a badge reader, put the successful match inside the loop and the missing-badge message in else. Returning from the function also bypasses the loop's else. A short helper returning the found badge is often easier to read than several flags.

## Trace the scanner as a sequence of decisions

Before writing a larger loop, draw one row for every input the program might inspect. The important part is to record the state after the current iteration. Once the scanner reaches its end marker, processing must stop even if more lines exist in the same file.

| Incoming line | Decision | Accepted badges after this step |
| --- | --- | --- |
| Empty text | Skip this iteration | Empty list |
| R4 | Append the badge | R4 |
| END | Finish the loop | R4 |
| R9 | Never inspected | R4 |

A student often describes continue as stopping the loop. It stops only the remaining work in the current iteration. The next item can still reach the loop body. Break exits the nearest enclosing loop, after which execution continues at the statement following that loop. Pass simply occupies a place where Python requires a statement.

To see why pass cannot replace continue, follow the indentation here.

```python
accepted = []
for item in ["", "R4"]:
    if not item:
        pass
    accepted.append(item)
print(accepted)
```

The output contains the empty string followed by R4. Pass performed no action, so execution reached append. A temporary placeholder in an unfinished function is one legitimate use of pass. When a particular record must never reach the next statement, express that control decision explicitly.

## Choose an iterable that matches the task

A for loop requests the next element from an iterator until the iterator is exhausted. This means the loop does not need to know the total number of elements before beginning. A list, a range, an open file and a generator all provide an iteration interface. Their memory use and their ability to be traversed again can differ considerably.

### Counting with range

A range describes an arithmetic sequence. Its stop value is excluded, much like the right boundary of a string slice. A positive step moves upward and a negative step moves downward. The following example creates lesson numbers, even-numbered desks and a countdown.

```python
print(list(range(1, 5)))
print(list(range(2, 11, 2)))
print(list(range(3, 0, -1)))
print(list(range(3, 0)))
```

The first result contains one through four. The second contains two, four, six, eight and ten. The countdown contains three, two and one. The last result is empty because the default positive step cannot move from three toward zero. The examples convert ranges to lists so the values are visible. A normal loop can iterate over a range directly without storing a separate list of all its numbers.

### Keep source line numbers with enumerate

A data import needs to tell a coordinator which input row has the problem. If the first row contains column headings, the first actual record appears on line two. Enumerate can assign that number without a separate counter.

```python
lines = ["R4", "   ", "R9", "END", "R2"]
for line_number, raw in enumerate(lines, start=2):
    badge = raw.strip()
    if not badge:
        print("Empty line", line_number)
        continue
    if badge == "END":
        print("Stopped at", line_number)
        break
    print("Accepted", line_number, badge)
```

```text
Accepted 2 R4
Empty line 3
Accepted 4 R9
Stopped at 5
```

Notice that the empty line still has a source number. Counting only successful records would report R9 as the second badge, but that number would be wrong for someone opening the original file. Keep the source position and accepted count as separate observations.

### Walk two related collections together

Suppose the scanner provides identifiers and times in separate arrays. You can pair corresponding elements with zip. The default behaviour stops when the shorter input ends, which can hide a missing timestamp. In Python 3.11 the strict option checks the lengths while the iterator is consumed.

```python
badges = ["R4", "R9"]
minutes = [538, 546]
for badge, minute in zip(badges, minutes, strict=True):
    hour, remainder = divmod(minute, 60)
    print(badge, f"{hour:02d}:{remainder:02d}")
```

The times are 08:58 and 09:06. Remove the second timestamp and the loop raises ValueError during iteration. The first pair can already have been processed by then. If a batch must succeed or fail as a whole, validate the complete input first or apply changes inside an appropriate database transaction.

## Design a while loop that always makes progress

A while loop checks its condition before each iteration. It is useful when a process has a stopping rule but the number of iterations depends on the data. The key design question is what changes on every possible path back to the condition.

A scanner can try at most three times to collect the first nonempty badge. It should stop if the input source ends earlier. The following version accepts any iterable, including one that cannot tell us its length.

```python
def first_badge(source, limit=3):
    if limit < 0:
        raise ValueError("Negative attempt limit")
    records = iter(source)
    attempts = 0
    while attempts < limit:
        raw = next(records, None)
        if raw is None:
            break
        attempts += 1
        badge = raw.strip()
        if not badge:
            continue
        if badge == "END":
            break
        return badge, attempts
    return None, attempts

print(first_badge(["", " R4 ", "R9"]))
print(first_badge(["", "", "", "R4"]))
print(first_badge(["END", "R9"]))
print(first_badge([]))
```

The first call returns R4 after two attempts. The second returns None after three, leaving R4 unread. The third consumes the end marker and stops at one attempt. The final call reports zero attempts because the source was already exhausted. This contract assumes real records are strings, so None can safely represent exhaustion.

Moving the increment below the empty-check branch would allow blank records to escape the retry budget. A finite list would eventually finish, but an endless source of empty lines could keep the loop running indefinitely. Advancing the attempt counter before any continue gives the loop a measurable upper bound.

## Use loop else when searching for a record

A for loop can distinguish finding a match from running out of candidates. The else suite runs when the loop reaches ordinary exhaustion without executing break. The else belongs to the loop at the same indentation level.

```python
def find_badge(rows, target):
    for position, badge in enumerate(rows, 1):
        if badge == target:
            break
    else:
        return "missing"
    return f"found at {position}"

print(find_badge(["R4", "R9"], "R9"))
print(find_badge(["R4", "R9"], "Q1"))
print(find_badge([], "R9"))
```

The outputs are found at 2, missing and missing. On empty input, the else suite returns before the function tries to use position. Replacing the break with an immediate return inside the match is also a reasonable design. Choose the arrangement that makes the post-search work easiest to understand.

## Nested loops and the scope of break

Imagine two independently recorded class sessions. Each session has its own END marker. The first marker should close the current session without discarding all subsequent sessions. Place the termination test inside the loop reading one session.

```python
sessions = {
    "morning": ["R4", "R4", "END", "R9"],
    "evening": ["R4", "R9", "END"],
}
for session, rows in sessions.items():
    seen = set()
    for badge in rows:
        if badge == "END":
            break
        if badge in seen:
            continue
        seen.add(badge)
    print(session, len(seen))
```

The morning count is one and the evening count is two. The set is created anew for each session. Placing it outside both loops would carry state across sessions and could lead to rejecting a genuine second attendance. Test that mistake with one morning-only learner and a completely different evening-only learner. The original fixture happens to share a badge, which can conceal some kinds of state leakage.

## Verify the loop with behavioural tests

Reuse first_badge from the earlier example. The strongest test here checks the unread portion of an iterator. It can catch an implementation that returns the right badge but unnecessarily consumes the rest of the source.

```python
source = iter(["", "R4", "R9"])
assert first_badge(source) == ("R4", 2)
assert next(source) == "R9"

limited = iter(["", "", "", "R7"])
assert first_badge(limited) == (None, 3)
assert next(limited) == "R7"

untouched = iter(["R8"])
assert first_badge(untouched, 0) == (None, 0)
assert next(untouched) == "R8"
print("All scanner checks passed")
```

**Interview follow-up. Why avoid removing elements from a list while iterating forward through it?** Removing an element moves later elements into earlier positions. The iterator can advance past the item that just moved into the current position. When building a cleaned list, use a separate result collection or a comprehension. If another part of the program needs the original list object, replace its contents through a slice after the new list is complete.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python for and while Loops** | An empty scan enters the list | Use continue instead of an empty pass branch |
| [Python if, elif and else](/notes/python-full-stack/python-if-elif-and-else/) | Top marks get an ordinary pass | Put the highest qualifying threshold first |
| [Python Function Arguments](/notes/python-full-stack/python-function-arguments/) | One call remembers another call's rows | Allocate a fresh collection inside each call |

## Interview question

**How can a retry loop run forever?**

A continue before the counter update can keep the condition true indefinitely.

## Practice exercise

Use a while loop to allow three attempts at reading a nonempty badge. Count an empty attempt and stop immediately on success.

### Check your solution

An empty string followed by R4 should consume two attempts. Three consecutive empty inputs should finish without admitting anyone or waiting for a fourth input.

## Key takeaways

- Use continue instead of an empty pass branch.
- A for loop consumes an iterable while a while loop repeats as long as its condition remains true.

**Next:** [Python Function Arguments](/notes/python-full-stack/python-function-arguments/).
