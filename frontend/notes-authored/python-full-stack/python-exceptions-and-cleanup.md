---
title: Python Exceptions and Cleanup
description: Learn Python try, except, else, finally and exception chaining. Separate invalid rows from file failures and test a batch importer with custom exceptions.
---
## The idea in one sentence

**An exception interrupts normal execution until a matching handler accepts it or it reaches the caller.**

## A practical example

A negative attendance count signals an invalid business value while a word signals a failed integer conversion. Report these cases separately.

**Study focus** — `Exception handling: try / except / else / finally, custom exceptions`

Use Python 3.11 or later in a local practice environment.

```python
class NegativeCount(ValueError):
    pass
for raw in ["4", "-1", "five"]:
    try:
        n = int(raw)
        if n < 0:
            raise NegativeCount()
    except NegativeCount:
        print("negative")
    except ValueError:
        print("invalid")
    else:
        print(n)
    finally:
        print("checked")
```

## How it works

Four prints on success, then negative and invalid on the failing iterations. Checked appears three times. The specific exception must precede its broader parent.

### A closer look

Returning inside finally can suppress an exception raised by the protected block. Keep finally focused on cleanup, and use with for resources that provide a context manager. When turning a parser error into an application-specific error, use exception chaining so the original reason remains available to developers. Report the source row number without disclosing private row contents.

## Decide which failures the caller can recover from

Imagine a CSV file with a hundred attendance records. A blank count in one row leaves the other ninety-nine rows understandable. An unreadable file prevents the importer from reaching any record. A programming error that accidentally refers to a misspelled variable calls for a code correction. Reporting all three as invalid input would leave a coordinator trying to repair a perfectly valid spreadsheet.

An exception carries a type, a value and traceback information. Its type can be used to select a recovery path. Its value often explains what happened. The traceback shows the active call chain that led to the failure. Read the final exception line first, then work back to the nearest line your application owns.

| Failure | Likely exception | Useful response |
| --- | --- | --- |
| A text field contains five instead of 5 | ValueError during integer conversion | Report the field and row |
| A required dictionary key is absent | KeyError | Check whether the input schema was validated |
| A path does not exist | FileNotFoundError | Confirm the intended source path |
| A process cannot read a file | PermissionError | Check the authorised location and role |
| An object has an unexpected type | TypeError | Inspect the caller and the documented contract |

## Trace the four parts of exception handling

Keep the protected operation inside try as small as practical. Except handles a matching failure from that region. Else runs when the try suite finishes normally without an exception or early transfer of control. Finally performs cleanup as control leaves the statement, including when a handler cannot resolve the failure.

```python
def demonstrate(raw):
    events = []
    try:
        events.append("converting")
        value = int(raw)
    except ValueError:
        events.append("rejected")
    else:
        events.append(f"accepted {value}")
    finally:
        events.append("finished")
    return events

print(demonstrate("12"))
print(demonstrate("twelve"))
```

The successful path records converting, accepted 12 and finished. The second records converting, rejected and finished. A TypeError from `int(None)` would bypass this particular handler, execute finally and propagate to the caller. Decide explicitly whether None is an expected missing input or a violation of a function that promised to provide text.

An important advantage of else is that an exception raised in the success work cannot be intercepted by the except clause attached to the earlier try. Suppose conversion succeeds but a reporting routine later raises ValueError because its configuration is incorrect. Putting both operations in one broad try block can incorrectly mark a valid learner record as malformed.

## Build an exception vocabulary for one application

A custom exception lets callers handle a familiar category without knowing the exact source of each underlying failure. In this example a coordinator can distinguish an unrecognised count from a recognised integer outside the permitted range. Both inherit from a single application error that carries a record number.

```python
class RowError(ValueError):
    def __init__(self, number, reason):
        self.number = number
        self.reason = reason
        super().__init__(f"Record {number}: {reason}")

class CountFormatError(RowError):
    pass

class CountRangeError(RowError):
    pass

def parse_count(number, raw):
    if not isinstance(raw, str):
        raise TypeError("Expected a text field")
    try:
        count = int(raw)
    except ValueError as cause:
        raise CountFormatError(number, "expected an integer") from cause
    if not 0 <= count <= 60:
        raise CountRangeError(number, "outside classroom capacity")
    return count
```

The explicit `from cause` associates the application error with the underlying conversion failure. A developer inspecting the traceback can see both. The learner-facing message can use the short reason without revealing the raw record. Counts from zero through sixty are acceptable in this particular classroom. A different classroom would need its capacity supplied through a parameter or configuration.

The conversion follows Python's int syntax. A leading sign or surrounding space can be accepted. If the file format requires only ASCII digits, check that lexical requirement before conversion. A mathematically valid number can still violate a file format's written contract.

## Continue after expected row errors

Use the definitions above in the same script. The import function catches only the application-specific failures for which it has a recovery policy. A caller that accidentally passes an unexpected object still receives a TypeError.

```python
def inspect_rows(values):
    accepted = []
    rejected = []
    for number, raw in enumerate(values, start=1):
        try:
            count = parse_count(number, raw)
        except RowError as error:
            rejected.append((error.number, error.reason))
        else:
            accepted.append(count)
    return accepted, rejected

good, bad = inspect_rows(["0", "sixty", "61", "42"])
print(good)
print(bad)
assert good == [0, 42]
assert [number for number, reason in bad] == [2, 3]
```

There are two successful records. A valid zero survives the decision. Record two fails during parsing and record three fails the capacity check. If the service requires all-or-nothing imports, perform this validation before committing any changes. A loop that catches exceptions does not itself give the surrounding writes transactional behaviour.

### Handler order matters

Python checks exception clauses in order. A handler for RowError also accepts a CountFormatError because the latter inherits from RowError. If a format error needs a particular message, place that handler before the broader base class. Several unrelated exceptions can share a recovery path through a tuple such as `except (FileNotFoundError, PermissionError)`. Keep the original exception available when the diagnostic distinction matters.

## Observe cleanup when work fails

A file-like object is a convenient way to observe resource cleanup without needing a real external service. The context manager closes the stream when execution leaves its block. The outer handler can inspect the closed flag even though processing stopped early.

```python
from io import StringIO

stream = StringIO("7\nwrong\n12\n")
try:
    with stream:
        for number, raw in enumerate(stream, 1):
            print(parse_count(number, raw))
except CountFormatError as error:
    print(error)
    print("Original cause", type(error.__cause__).__name__)
print("Closed", stream.closed)
```

The visible output starts with seven. The next line fails and is reported as record two. The original cause is ValueError and the stream is closed. The final twelve never reaches parse_count because the handler sits outside the loop. Move the expected handler inside the loop when the policy is to continue to the next record. The position of the handler determines how much work is abandoned.

## Write tests that reject the wrong kind of success

When testing a failure path, ensure the test fails if the function unexpectedly returns. Also check the useful attributes of the error. Merely accepting any exception can hide a broken import, a misspelled name or a setup problem.

```python
def check_failure(raw, expected):
    try:
        parse_count(9, raw)
    except expected as error:
        assert error.number == 9
        assert error.reason
    else:
        raise AssertionError("Expected rejection")

check_failure("many", CountFormatError)
check_failure("-1", CountRangeError)
check_failure("61", CountRangeError)
assert parse_count(1, "60") == 60

try:
    inspect_rows([None])
except TypeError:
    print("Unexpected input type was propagated")
else:
    raise AssertionError("The caller error was hidden")
```

The final test protects a design decision. A programmer supplying a list of nontext objects should learn about the mismatch immediately. The person reviewing a normal import should see record numbers and actionable corrections instead of internal implementation details.

**Interview follow-up. What does a bare raise do inside an exception handler?** It propagates the active exception while retaining its original traceback. This is useful when a layer can add a log entry or perform limited cleanup but cannot decide how to recover. Raising a new application exception with explicit chaining is helpful when the next layer understands a different vocabulary. Avoid recording the same failure at every layer, since repeated log entries can obscure how many operations actually failed.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Exceptions and Cleanup** | All failures have one label | Catch the narrow exception at the conversion boundary |
| [Python Text, CSV and JSON Files](/notes/python-full-stack/python-text-csv-and-json-files/) | A quoted comma creates another column | Use a CSV parser with newline handling |
| [Python Classes and Objects](/notes/python-full-stack/python-classes-and-objects/) | Two batches share a roster | Allocate the set in the instance initializer |

## Interview question

**Why put success work in else?**

A failure in that work should propagate separately instead of being mistaken for a conversion error.

## Practice exercise

Add a rejected-row counter. Confirm cleanup runs for successful and unsuccessful rows and unrelated exceptions still propagate.

### Check your solution

The first input succeeds and two rows are rejected. Cleanup runs three times. A deliberately unrelated exception must still reach the caller instead of increasing the rejection count.

## Key takeaways

- Catch the narrow exception at the conversion boundary.
- An exception interrupts normal execution until a matching handler accepts it or it reaches the caller.

**Next:** [Python Classes and Objects](/notes/python-full-stack/python-classes-and-objects/).
