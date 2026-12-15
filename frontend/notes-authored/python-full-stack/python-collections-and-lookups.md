---
title: Python Collections and Lookups
description: Compare Python lists, tuples, sets and dictionaries using an attendance tracker. Practise comprehensions, grouping, duplicate detection and reliable lookups.
---
## The idea in one sentence

**Lists preserve sequence, tuples hold fixed positions, sets track membership and dictionaries associate keys with values.**

## A practical example

Two attendance scans for the same learner should produce one attendance record and two audit events. Keep the raw list and derive a separate lookup.

**Study focus** — `Lists, tuples, sets, dictionaries — operations and comprehensions`

Use Python 3.11 or later in a local practice environment.

```python
scans = [("A", 8), ("B", 9), ("A", 10)]
seen = {name for name, hour in scans}
last = {name: hour for name, hour in scans}
print(len(seen), last["A"])
print([n for n, h in scans if h < 10])
```

## How it works

Two unique names remain. A maps to ten because later assignments replace earlier values. The filtered list preserves the order A then B.

### A closer look

Suppose the scans arrive out of time order. A dictionary comprehension retains the last row encountered even when that row contains an earlier timestamp. To find the latest event compare each timestamp with the maximum already recorded for that learner. Maintain a separate event list when audit order matters. A set alone cannot reconstruct how many duplicate scans occurred or when they happened.

## Decide what a single row represents

Suppose a class runs from 09:00 to 10:30. Mina scans her card at the door, leaves to collect a notebook and scans again when she returns. The coordinator needs to know how many people attended. The caretaker needs to know how many times the scanner was used. These are different questions about the same events.

If you discard repeated names while loading the records, you can no longer calculate scanner activity. If you count every scan as another person, the attendance figure becomes unreliable. A useful design keeps the original events and builds smaller views for each question. For this lab, a scan is a pair consisting of a learner identifier and the number of minutes after midnight.

```python
events = [
    ("S07", 538),
    ("S12", 542),
    ("S07", 550),
    ("S18", 540),
]
print(len(events))
print(len({student for student, minute in events}))
```

Four scans represent three learners. The times correspond to 08:58, 09:02, 09:10 and 09:00. The last record was received after the 09:10 scan, even though its timestamp is earlier. Keeping arrival order separate from event time will matter when you calculate who arrived first.

## Lists for ordered work

A list preserves insertion order, supports positional access and allows repeated values. Index zero identifies the earliest received event in this example. Negative one identifies the most recently received event. Neither position alone establishes the earliest or latest actual timestamp.

```python
queue = [("S07", 538), ("S12", 542)]
queue.append(("S07", 550))
queue.extend([("S18", 540), ("S22", 555)])
print(queue[0])
print(queue[-2:])
print(queue.pop())
print(len(queue))
```

The first result is the pair for S07 at minute 538. Slicing the last two entries produces a new list containing S18 and S22. Pop removes and returns the final S22 event. Four records remain. Append accepts a single item, while extend consumes an iterable and adds each of its items. Accidentally extending a list with a string inserts individual characters, which can be hard to notice if the identifiers are short.

### When to sort a copy

An attendance report needs chronological order, but a diagnostics view needs the original arrival sequence. Use sorted to get another list. Supply the timestamp as a key so Python does not sort primarily by the learner identifier.

```python
events = [("S07", 538), ("S12", 542), ("S07", 550), ("S18", 540)]
chronological = sorted(events, key=lambda event: event[1])
print([student for student, minute in chronological])
print(events[-1])
```

The first output lists S07, S18, S12, S07. The original last event remains S18 at minute 540. Python's sort is stable, so two equal timestamps retain their original relative order. If two computers must reach an identical ordering from different arrival sequences, provide a deterministic secondary key such as a persistent event identifier.

## Tuples for fixed records

A tuple is convenient when a value consists of a known sequence of parts. Reading `student, minute = event` gives the parts meaningful local names. Unpacking also exposes an unexpected third field instead of silently assigning it to another column. A tuple with a single item requires a trailing comma, as shown by `("S07",)`.

A pair of course ID and learner ID can identify a membership. A pair of session ID and learner ID can identify attendance. The difference becomes visible the moment the learner comes back for the next class.

```python
present = {("MON", "S07"), ("TUE", "S07"), ("MON", "S07")}
print(len(present))
print(("TUE", "S07") in present)
print(("WED", "S07") in present)
```

There are two distinct pairs. The same learner is correctly counted once on each of two days. Real timetables need a durable session identifier because two classes can occur on the same weekday. A tuple is a suitable key only when its elements are hashable. A tuple containing a list can still refer to mutable contents and cannot be used as a set member.

## Sets for questions about membership

A set stores unique hashable values. It can answer questions about attendance with a few direct operations. Always compare sets built from the same kind of identifier. Comparing a set of display names with a set of roll numbers would classify every record incorrectly.

```python
registered = {"S07", "S12", "S18", "S30"}
scanned = {"S07", "S12", "S18", "S99"}
print("Confirmed", sorted(registered & scanned))
print("Missing", sorted(registered - scanned))
print("Review", sorted(scanned - registered))
print("Disagreement", sorted(registered ^ scanned))
```

| Operation | Learners returned | Interpretation |
| --- | --- | --- |
| Intersection | S07, S12, S18 | Both registered and scanned |
| Registered minus scanned | S30 | Registered without a scan |
| Scanned minus registered | S99 | Scan requiring investigation |
| Symmetric difference | S30, S99 | Appears on only one side |

The order of a set's iteration is not an ordering policy for a report. Sort the result explicitly when readers need repeatable output. The missing list identifies records that need confirmation. A broken scanner, late synchronisation or an approved manual check-in could explain a missing event. The application should distinguish a missing scan from a final absence decision.

## Dictionaries for grouping and lookup

A dictionary maps each key to a single current value. That value can itself be a collection. For a report that shows every scan per learner, create a list for each identifier and append each new time to the corresponding list.

```python
from collections import defaultdict

events = [("S07", 550), ("S12", 542), ("S07", 538), ("S18", 540)]
times = defaultdict(list)
for student, minute in events:
    times[student].append(minute)

first = {student: min(minutes) for student, minutes in times.items()}
print(times["S07"])
print(first["S07"])
print(first.get("S30"))
```

The values for S07 arrive as 550 followed by 538. The minimum is 538. Looking up S30 with get returns None because no scan exists. A bracket lookup on an ordinary dictionary would raise KeyError for an absent key. On a defaultdict, reading an absent key through brackets can create a new entry. Use get or a membership test if the question should have no side effects.

### Avoid accidentally sharing one list

A shortcut such as `dict.fromkeys(["S07", "S12"], [])` creates two keys referring to the same list. Appending a scan to one would make it visible under the other. A dictionary comprehension evaluating an empty list for each iteration allocates separate lists.

```python
roster = ["S07", "S12"]
times = {student: [] for student in roster}
times["S07"].append(538)
print(times)
assert times["S07"] is not times["S12"]
```

Only S07 should contain a recorded time. The identity assertion checks the structural reason for the correct result and helps catch a later refactor that might reintroduce shared state.

## Combine comprehensions into a practical report

The following program accepts events for one session, counts extra scans, records the earliest scan per learner and identifies late arrivals. The agreed rule is that a learner arriving at exactly 09:00 is on time. An unregistered scan appears in the review list and cannot create an attendance record.

```python
def attendance(events, registered, cutoff=540):
    first = {}
    extras = 0
    review = set()
    for student, minute in events:
        if student not in registered:
            review.add(student)
            continue
        if student in first:
            extras += 1
            first[student] = min(first[student], minute)
        else:
            first[student] = minute

    late = [s for s, minute in first.items() if minute > cutoff]
    return {
        "present": len(first),
        "extra_scans": extras,
        "late": sorted(late),
        "missing": sorted(registered - set(first)),
        "review": sorted(review),
    }

rows = [("S07", 550), ("S12", 542), ("S07", 538),
        ("S18", 540), ("S99", 535)]
result = attendance(rows, {"S07", "S12", "S18", "S30"})
print(result)
assert result == {
    "present": 3,
    "extra_scans": 1,
    "late": ["S12"],
    "missing": ["S30"],
    "review": ["S99"],
}
```

The first S07 event suggests a late arrival. The later synchronised event corrects that conclusion. Calculate late arrivals after consuming the input so the earlier timestamp can change the decision. S18 arrives at the exact cutoff and is on time. S99 is handled before the duplicate count because extras in this report refer only to registered learners.

## Interview follow-up on time and memory

**Why keep a set of registered learners instead of searching a list for every scan?** A list membership check can inspect every element before discovering that a learner is absent. A set uses hashes and usually performs membership checks in constant average time. Building the set has its own cost. It is particularly valuable when the same roster is checked repeatedly.

For a large file, the final algorithm can accept an iterator of events and retain only the earliest time per learner, the review set and a few counters. It no longer needs a list of every timestamp in memory. Sorting the output still costs time, and any audit history must be preserved separately. Decide which later questions the report must support before discarding the raw events.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Collections and Lookups** | An older event arrives late | Compare timestamps instead of trusting arrival order |
| [Python Strings and Slicing](/notes/python-full-stack/python-strings-and-slicing/) | Suffix length varies | Split on the delimiter instead of a fixed position |
| [Python if, elif and else](/notes/python-full-stack/python-if-elif-and-else/) | Top marks get an ordinary pass | Put the highest qualifying threshold first |

## Interview question

**Can a tuple contain a list?**

Yes, but that tuple cannot serve as a dictionary key because one element is unhashable.

## Practice exercise

Build a first-scan lookup using setdefault. Check that A now maps to eight without changing the original list.

### Check your solution

The first-scan mapping should contain A at eight and B at nine. The three event tuples must remain available for reconstructing the original sequence.

## Key takeaways

- Compare timestamps instead of trusting arrival order.
- Lists preserve sequence, tuples hold fixed positions, sets track membership and dictionaries associate keys with values.

**Next:** [Python if, elif and else](/notes/python-full-stack/python-if-elif-and-else/).
