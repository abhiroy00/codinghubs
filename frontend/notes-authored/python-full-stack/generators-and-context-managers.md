---
title: Generators and Context Managers
description: Learn Python iterators, generators and context managers through a streaming log reader. Trace yield, next, exhaustion, early exits and file cleanup.
---
## The idea in one sentence

**A generator pauses at yield, while a context manager defines entry and cleanup around a block.**

## A practical example

A log viewer needs the first matching line from a large file. Keep the stream open during iteration and close it even if the search stops early.

**Study focus** — `Iterators, generators (yield), context managers (with statement)`

Use Python 3.11 or later in a local practice environment.

```python
from io import StringIO
def hits(lines):
    for line in lines:
        if "FAIL" in line:
            yield line.strip()
with StringIO("OK\nFAIL 7\nFAIL 8") as stream:
    results = hits(stream)
    print(next(results))
print(stream.closed)
```

## How it works

The first next call consumes two lines and returns FAIL 7. Leaving the block closes the stream before the last line is requested.

### A closer look

Calling iter on a list creates a new iterator each time. Calling iter on an existing generator returns that same generator. Consequently a second loop over exhausted results yields nothing. Convert to a list only when repeated traversal justifies retaining all items. For a very large log, reopen the source deliberately or compute the needed statistics during the first pass.

## Separate a collection from its current position

Imagine a printed attendance register with two bookmarks. A coordinator starts checking the names at the beginning while a teacher continues from halfway down the page. The underlying register is the same. Each reader has a different current position. An iterable supplies a way to obtain an iterator, and an iterator is responsible for remembering progress through a sequence of values.

```python
records = ["A", "B", "C"]
one = iter(records)
two = iter(records)
print(next(one), next(one))
print(next(two))
print(list(one))
print(list(one))
print(list(records))
```

The first iterator advances through A and B. The second starts at A independently. Converting the first iterator to a list collects only C. A repeated conversion produces an empty list. The source collection still contains all three records because the iterator owns the current position.

When a for loop starts, Python obtains an iterator and requests items until the iterator signals exhaustion with StopIteration. A direct call to next without a fallback exposes that exception. Passing a second argument to next supplies a value for the exhausted case. Choose a sentinel that cannot be mistaken for a real record.

```python
missing = object()
stream = iter([None, 0, "finished"])
for attempt in range(4):
    item = next(stream, missing)
    print("exhausted" if item is missing else repr(item))
```

The first result is the actual None stored in the source. Zero appears on the next line, followed by the string and finally the exhaustion message. Using a plain truthiness test would confuse zero and None with the end of the stream.

## Turn an ordinary function into a generator

A function containing yield in its body can produce values over time. Calling it gives a generator object. The function body begins executing when the caller requests a value. At each yield Python suspends execution and retains the local state needed to resume later.

```python
def pages(total):
    print("starting")
    for number in range(1, total + 1):
        print("preparing", number)
        yield number
        print("resuming after", number)
    print("finished")

reader = pages(2)
print("created")
print("received", next(reader))
print("received", next(reader))
print("fallback", next(reader, "end"))
```

The first line is created. The call that constructs the generator has not yet reached starting. Requesting the first page prints starting and preparing 1 before yielding one. Requesting the second page continues after the earlier yield, so the resuming message appears before preparing 2. The final request executes the remaining statements, reaches the end and supplies the fallback.

| Action | Active work | Generator state after the action |
| --- | --- | --- |
| Call pages | Construct the iterator | Created |
| First next | Begin the loop and yield one | Suspended |
| Second next | Resume and yield two | Suspended |
| Third next | Finish the loop | Exhausted |

A return statement inside a generator ends iteration. To forward values from another iterable, yield from can be clearer than writing a small forwarding loop. For example, a reader that receives several batches can yield from each batch in order. It can then serve one consumer without combining all batches into a large intermediate list.

## Build a streaming log reader in stages

A learning portal writes one event per line. The operations team needs to read only failed submissions and retain their original line numbers. Start with a generator that recognises a precise status field. Looking for the letters FAIL anywhere in a line could accidentally match an explanatory message inside a successful event.

```python
from io import StringIO

def failures(lines):
    for number, line in enumerate(lines, 1):
        state, separator, detail = line.strip().partition(" ")
        if separator and state == "FAIL":
            yield number, detail

sample = "OK 1\nFAIL upload\nOK previous FAIL resolved\nFAIL export\n"
with StringIO(sample) as handle:
    rows = failures(handle)
    print(next(rows, None))
    print(list(rows))
```

The first result identifies line two and upload. The remaining list contains line four and export. Line three is successful even though its description includes FAIL. The parser makes the field position significant. A malformed line with no separator is ignored by this version. If malformed input itself needs investigation, count such rows separately and expose them in the final report.

A generator expression can handle a short transformation over the failures. A named generator is easier to extend when parsing requires source positions, several conditions or explicit error reporting. Both approaches allow a downstream consumer to stop before reading the entire source.

## Keep the resource alive until the work finishes

A common bug is to return a generator from inside a with block that owns its source. The caller receives the generator after the block has already closed the source. The error appears later, when the caller tries to iterate, which makes the original mistake easy to overlook.

```python
def broken_source():
    with StringIO("FAIL example\n") as handle:
        return failures(handle)

pending = broken_source()
try:
    print(next(pending))
except ValueError:
    print("The stream closed before reading")
```

A straightforward repair is to let the caller own the source and pass it into failures, as in the earlier example. A second repair is to make a generator own the resource throughout its iteration. The following example uses a temporary text stream and records exactly when the generator closes.

```python
from contextlib import closing

def managed_failures(text, events):
    with StringIO(text) as handle:
        try:
            events.append("opened")
            yield from failures(handle)
        finally:
            events.append("leaving generator")

events = []
with closing(managed_failures(sample, events)) as items:
    print(next(items))
print(events)
```

Even though the consumer requests only one result, closing calls the generator's close method at the end of its block. The finally clause executes and the stream context releases the resource. A simple break from a loop does not guarantee that a generator still referenced elsewhere has been closed immediately. Use an explicit ownership arrangement when prompt release matters.

## Create a context manager for a repeated pattern

A context manager can package setup and cleanup around a caller's block. The contextmanager decorator from the standard library turns a generator with one yield into this interface. Code before yield prepares the resource. Code in finally performs cleanup when the caller leaves the block, including when the caller raises an exception.

```python
from contextlib import contextmanager

@contextmanager
def recorded_stream(text, events):
    stream = StringIO(text)
    events.append("open")
    try:
        yield stream
    finally:
        stream.close()
        events.append("closed")

history = []
try:
    with recorded_stream(sample, history) as source:
        assert next(failures(source)) == (2, "upload")
        raise RuntimeError("stop early")
except RuntimeError as error:
    print(error)

assert source.closed
assert history == ["open", "closed"]
print(history)
```

The original RuntimeError reaches the outer handler after the resource has been released. A context manager that catches and silently discards that error could make the caller believe processing succeeded. Decide explicitly which errors, if any, the context manager can genuinely resolve.

## Estimate memory use and test early termination

A generator storing only one current line and a counter can process a large file with a small amount of working memory relative to the file size. That benefit disappears if the caller immediately builds a list containing every matching record. Sorting all failures also requires retaining enough data to order them. Counting failures can usually be done with a single pass.

```python
from itertools import islice

with StringIO(sample) as source:
    first_only = list(islice(failures(source), 1))
    assert first_only == [(2, "upload")]
    assert source.readline().startswith("OK previous")

with StringIO("OK 1\n") as source:
    assert next(failures(source), None) is None

print("Early exit and empty result verified")
```

The first test proves the reader left the third input line available. That property matters when a downstream process pays per page or retrieves results over a slow connection. The second test distinguishes a valid empty result from a broken resource. A clean reader should support both cases without leaking handles or interpreting missing data as an error.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Generators and Context Managers** | A lazy reader reaches a closed stream | Consume results within the lifetime of the stream |
| [Python Dunder Methods](/notes/python-full-stack/python-dunder-methods/) | Equal objects behave as different keys | Check equality and stable hashing together |
| [Python Decorators and Properties](/notes/python-full-stack/python-decorators-and-properties/) | A decorated function loses its name | Apply wraps to the forwarding function |

## Interview question

**Why avoid returning this generator from inside with?**

Later iteration would attempt to read from a closed resource. Let the generator own the context or consume it inside.

## Practice exercise

Use next with a fallback when there are no failures. Test a file containing only OK and explain when StopIteration would occur.

### Check your solution

The fallback appears only when no failure exists. A next call without a fallback on an exhausted generator raises StopIteration. Both paths must release the stream.

## Key takeaways

- Consume results within the lifetime of the stream.
- A generator pauses at yield, while a context manager defines entry and cleanup around a block.

**Next:** [Python Decorators and Properties](/notes/python-full-stack/python-decorators-and-properties/).
