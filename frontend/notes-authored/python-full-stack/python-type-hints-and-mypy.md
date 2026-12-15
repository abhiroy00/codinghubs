---
title: Python Type Hints and mypy
description: Learn Python type hints, optional values and mypy with a graded result lookup. Compare static checks with runtime validation and test real input errors.
---
## The idea in one sentence

**Type annotations describe intended values to readers and static tools before code runs.**

## A practical example

A grade lookup may return zero or no record. Exposing the missing case in its return type forces the caller to decide what to display.

**Study focus** — `Introduction to type hints and mypy`

Use Python 3.11 or later in a local practice environment.

```python
def lookup(roll: int) -> int | None:
    return {7: 0}.get(roll)
def label(score: int | None) -> str:
    if score is None:
        return "pending"
    return str(score)
print(label(lookup(7)), label(lookup(8)))
```

## How it works

The output is 0 pending. After the identity check the remaining branch handles an integer. Run python -m mypy on the saved file to inspect the inferred contract.

### A closer look

A dictionary lookup with get returns a possible missing value unless a suitable default is supplied. Narrow the type using an explicit check before formatting or arithmetic. Avoid silencing every warning with Any, which removes the evidence that a caller handles missing data. A TypedDict can document the expected keys of a parsed response, but a runtime validator still needs to inspect untrusted data.

## Start from a caller's question

A student dashboard requests a score for roll number seven. The database can return a score of zero, a positive score or no stored record. A caller that assumes every lookup returns an integer may add bonus marks to a missing result. The bug can remain hidden throughout development if the test database contains a result for every learner.

A type annotation makes the possible result shapes visible where the function is defined. In Python 3.11 the annotation `int | None` means that the value may be an integer or None. A static checker such as mypy can use that information to identify callers that attempt an operation before narrowing the possibilities.

The Python interpreter normally accepts function calls without enforcing those annotations. A caller can still supply a string to a parameter annotated as an integer. The application needs runtime validation wherever data comes from an external source. The combination of a clearly typed internal contract and explicit boundary checks reduces ambiguity about which layer is responsible for each error.

## Annotate a complete data flow

Consider the journey of a class register from stored records to the text shown on a result card. A dictionary associates integer learner identifiers with integer scores. A lookup can miss. A presentation function converts the possible result to a string. The code below can run without any third-party libraries.

```python
scores: dict[int, int] = {7: 0, 8: 81}

def find_score(roll: int, records: dict[int, int]) -> int | None:
    return records.get(roll)

def display_score(value: int | None) -> str:
    if value is None:
        return "Awaiting assessment"
    return f"{value}/100"

for roll in (7, 8, 9):
    print(roll, display_score(find_score(roll, scores)))
```

| Roll | Returned Python value | Displayed result |
| --- | --- | --- |
| 7 | Integer zero | 0/100 |
| 8 | Integer 81 | 81/100 |
| 9 | None | Awaiting assessment |

A branch testing `if not value` would classify zero as missing. The identity check distinguishes the exact case the caller needs to handle. It is also a form of type narrowing. After the early return, a type checker can infer that value in the final expression is an integer.

## Understand the parts of a function signature

A colon after a parameter name introduces its type. An arrow after the parameter list describes the returned value. A default argument is a separate decision. A parameter can allow None while still requiring a caller to provide some value.

```python
def required(value: int | None) -> str:
    return str(value)

def optional(value: int | None = None) -> str:
    return str(value)

print(required(None))
print(optional())
```

Both calls print the text None. Calling required without arguments would raise TypeError because its parameter has no default. The older annotation Optional[int] from typing expresses the same union as int combined with None. The word optional in the type name describes allowed values. The presence of a default determines whether omission is supported at the call site.

A function that only writes a line to a report can use a return annotation of None. That signals that the caller should not try to perform further numerical operations on its result. For a calculation returning several related values, a fixed-length tuple annotation can describe each position separately.

```python
def summarise(values: list[int]) -> tuple[int, float | None]:
    count = len(values)
    if count == 0:
        return 0, None
    return count, sum(values) / count

print(summarise([]))
print(summarise([0, 80]))
```

The empty input returns a count of zero with no average. The second input returns two and 40.0. A missing average and a measured average of zero are different results. The return annotation helps preserve that distinction in any caller that builds a report.

## Run mypy in the selected environment

Save the first example as marks.py inside the practice environment from the [virtual environment lesson](/notes/python-full-stack/python-venv-and-pip-freeze/). Install mypy in the project environment if required. The following commands assume python points to that environment.

```bash
python -m pip install mypy
python -m mypy marks.py
python -m mypy --strict marks.py
python marks.py
```

The second and third commands analyse the source. The final command actually executes it. Strict mode enables additional checks and can expose functions whose arguments have no annotations. Start with a small file so you can connect an individual diagnostic to a specific expression before checking an entire project.

### Reproduce one genuine type error

Create another file named bonus_example.py for this deliberate failure. Keep it separate from the working report. The example is valid Python syntax, but the expression in its return statement is unsafe for one of the declared input cases.

```python
def unsafe_bonus(score: int | None) -> int:
    return score + 1
```

Run the checker on this file. It should identify that adding an integer to a possible None is unsupported. Calling the function with 50 would appear to work at runtime. Calling it with None would raise TypeError. The static check provides evidence about a path that may never have been exercised by the current sample dataset.

Choose an explicit business rule before repairing the function. In this course, an unassessed learner remains unassessed. A score already at the maximum stays at one hundred.

```python
def bonus(score: int | None) -> int | None:
    if score is None:
        return None
    if not 0 <= score <= 100:
        raise ValueError("Score outside range")
    return min(score + 1, 100)

assert bonus(None) is None
assert bonus(0) == 1
assert bonus(99) == 100
assert bonus(100) == 100
print("Bonus cases passed")
```

The numeric range check is a runtime business constraint. An integer annotation by itself includes negative numbers and values above one hundred. A checker can establish that the addition is type compatible without determining that a particular course allows the value.

## Describe an external record with TypedDict

A result coming from a JSON service has named fields. A generic dictionary with unrestricted values tells a checker very little about those fields. A TypedDict gives the internal representation a precise shape. Construct that representation only after examining the incoming data.

```python
from typing import TypedDict

class Result(TypedDict):
    roll: int
    score: int | None

def parse_result(raw: object) -> Result:
    if not isinstance(raw, dict):
        raise ValueError("Expected an object")
    if "roll" not in raw or "score" not in raw:
        raise ValueError("Required field missing")
    roll = raw["roll"]
    score = raw["score"]
    if type(roll) is not int or roll < 1:
        raise ValueError("Invalid roll")
    if score is not None:
        if type(score) is not int or not 0 <= score <= 100:
            raise ValueError("Invalid score")
    return {"roll": roll, "score": score}

print(parse_result({"roll": 7, "score": 0}))
print(parse_result({"roll": 8, "score": None}))
```

The parser distinguishes an absent score field from a present field containing null after JSON decoding. It also rejects booleans because the contract requires integer measurements. Returning a newly constructed dictionary drops unrelated input fields. If an endpoint must reject unknown keys, add an explicit allowed-key comparison before constructing the result.

## Compare object, Any and an explicit union

A value annotated as object can be almost anything, so a checker requires evidence before allowing operations specific to a smaller type. An Any value lets many unchecked operations pass through static analysis. That can help while integrating an untyped library, but allowing Any to spread throughout an application makes errors harder to detect.

An explicit union expresses a finite set of expected alternatives. A union of integer and None describes the two known outcomes of a score lookup. It is usually more informative than either unrestricted alternative. Avoid using a cast solely to remove a warning. A typing cast tells the checker what to assume and does not turn a text field into a number at runtime.

**Interview follow-up. How do static checks and unit tests complement each other?** Static analysis can find a potential missing-value operation in a function before any test calls it with None. Runtime tests can verify that an already maximal score remains one hundred and that a blank record receives the intended message. A reliable review checks both the declared types and the actual rules that learners experience.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Type Hints and mypy** | Zero displays as missing | Narrow the optional type with an identity check |
| [Python venv and pip freeze](/notes/python-full-stack/python-venv-and-pip-freeze/) | A clean install lacks imports | Rebuild requirements using the intended project interpreter |
| [Python Regular Expressions](/notes/python-full-stack/python-regular-expressions/) | A partly valid ID passes | Use fullmatch for a whole-field rule |

## Interview question

**Do hints convert strings to numbers?**

Python does not enforce these annotations automatically. Parse and validate incoming values at runtime.

## Practice exercise

Temporarily remove the guard and add one to score. Compare the checker warning with the runtime failure for a missing roll number.

### Check your solution

The checker should flag arithmetic involving a possible None. For the absent learner, running the unguarded addition would raise TypeError before any display text can be produced.

## Key takeaways

- Narrow the optional type with an identity check.
- Type annotations describe intended values to readers and static tools before code runs.

**Next:** [HTML, CSS and JavaScript Forms](/notes/python-full-stack/html-css-javascript/).
