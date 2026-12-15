---
title: Python Variables and Data Types
description: Learn Python variables, int, float, str, bool and None with a student record importer. Practise safe conversions, missing scores, identity and decimal arithmetic.
---
## The idea in one sentence

**A variable binds a name to an object whose type determines which operations make sense.**

## A practical example

A registration sheet contains roll number 007, marks 0 and an empty attendance field. Converting every cell to a number would damage the identifier and erase a useful distinction.

**Study focus** — `Variables, data types (int, float, str, bool, NoneType)`

Use Python 3.11 or later in a local practice environment.

```python
roll = "007"
marks = 0
ratio = 0.0
present = None
for value in (roll, marks, ratio, present, False):
    print(type(value).__name__, bool(value))
```

## How it works

Only the nonempty str is truthy. The int, float, NoneType and bool values all test false for different reasons. Compare present with None by identity.

### A closer look

Consider a form that sends the text "False". Calling bool on it returns True because the string is nonempty. Define the accepted spellings, normalise whitespace and case, and reject unrecognised values. For money, keep integral paise or use Decimal built from text. A binary float is convenient for an approximate attendance ratio, but repeated decimal rounding can give a surprising final invoice.

## What assignment actually changes

Suppose a teacher writes the current attendance count on a whiteboard and a coordinator copies the number into a report. Later the teacher adds one learner. The report still contains yesterday's number. Python can produce the same behaviour with two names bound to integers.

```python
current = 24
reported = current
current = current + 1
print(current, reported)
```

The output is `25 24`. Read the assignment from right to left. Python first looks up current, adds one and produces the integer 25. It then binds the name current to that result. The earlier assignment made reported refer to the value 24. There is no live equation connecting the names.

Now change the kind of object involved. A list can be edited in place. Imagine the report contains the learners' names instead of a single count.

```python
roster = ["Riya", "Kabir"]
report = roster
roster.append("Mina")
print(report)
print(report is roster)
```

Both names refer to the same list. The output includes Mina followed by True on the next line. Appending modifies the shared list. To preserve a snapshot of this particular roster use `report = roster.copy()` before appending. That produces a shallow copy, which is sufficient for a flat list of strings. If the list contains dictionaries, both lists can still refer to the same nested dictionaries.

A useful debugging question is whether the statement changes a binding or changes the object behind a binding. Reassigning the name roster to a brand-new list leaves the previous list accessible through report. Calling a mutating method on the original list changes what both names see.

## Choose a representation from the question you need to answer

| Field as received | Python representation | Useful operation | Failure to avoid |
| --- | --- | --- | --- |
| Roll number 007 | str | Match an exact label | Losing the leading zeroes |
| Number of classes 12 | int | Count or compare | Accepting a fractional count |
| Completion ratio 0.75 | float | Approximate a measurement | Rounding before the comparison |
| Consent recorded as yes | bool after explicit parsing | Test a decision | Treating every nonempty string as yes |
| Attendance not yet entered | None | Detect missing information | Treating missing as absent |

### Integers and exact quantities

Python integers support exact whole-number arithmetic, subject to practical resource limits. For a simple practice report, represent ₹149.50 as 14950 paise. Multiplying by three gives exactly 44850 paise. Keep the unit in the variable name so a future caller can tell whether a value represents rupees or paise.

```python
fee_paise = 14_950
learners = 3
total_paise = fee_paise * learners
rupees, paise = divmod(total_paise, 100)
print(f"INR {rupees}.{paise:02d}")
```

The output is INR 448.50. Underscores make a numeric literal easier to read without changing its value. Divmod gives the quotient and remainder together. The format instruction pads the last part to two places, so five paise would display as 05. The example assumes nonnegative amounts. Refunds and discounts need an explicit sign and rounding policy.

### Floats and approximate measurements

The number 0.1 has no finite representation in ordinary binary floating-point arithmetic. A familiar consequence appears when adding decimal fractions. Compare a calculation using binary floats with a decimal calculation for values entered as text.

```python
from decimal import Decimal
from math import isclose

measured = 0.1 + 0.2
print(measured)
print(measured == 0.3)
print(isclose(measured, 0.3, rel_tol=1e-9))
print(Decimal("0.1") + Decimal("0.2"))
```

On a typical Python installation these lines display 0.30000000000000004, False, True and 0.3. The third line asks whether the difference falls within the stated tolerance. For quantities near zero, a meaningful absolute tolerance can also be necessary. Choose tolerances from the measurement's precision. A grading policy expressed as an exact count may be better implemented with integers.

For example, at least 75 percent attendance means at least three of every four classes. With a positive number of scheduled classes, compare `4 * attended >= 3 * scheduled`. Nine of twelve satisfies the rule exactly. Eight of eleven does not. Keep a separate branch for a batch with no scheduled classes so the system can show pending instead of making an eligibility decision.

### Strings and conversion boundaries

The built-in input function returns text. Browser form fields and CSV columns also frequently arrive as text. A digit-shaped string can look perfectly numeric when printed. Use repr during debugging to reveal quotes, tabs and surrounding whitespace.

```python
raw = " 007 "
print(repr(raw))
clean = raw.strip()
print(clean + "1")
print(int(clean) + 1)
print(clean * 2)
```

Concatenation gives 0071. Integer addition gives 8. Repetition gives 007007. All three operations are legal, but only one may match the reader's intention. If clean is an identifier, the arithmetic conversion loses information. If clean is an inventory count, the numeric interpretation is probably useful.

## Equality, identity and the special case of booleans

Equality asks whether two objects compare as equivalent values. Identity asks whether they are literally the same object. Two separately created lists can compare equal while remaining independent. Use `==` for ordinary value comparison and `is None` for the single missing-value object.

```python
left = [7]
right = [7]
print(left == right, left is right)
print(True == 1, isinstance(True, int))
print(type(True) is int)
```

The output is True False, then True True, then False. Python's bool is a subclass of int. That relationship is convenient for counting successful conditions. For a JSON score field, accepting true as the integer one would usually be a data error. If the contract specifically requires a built-in integer, check the exact type. If other integer-like classes should be allowed, specify that policy separately and exclude booleans deliberately.

## Build a small registration importer

The input contract for this lab accepts a three-digit ASCII roll number, an optional integer score between zero and one hundred and an optional attendance word. Empty fields mean that data is pending. A row containing an unknown attendance word must raise a clear error. The importer below expects a mapping whose three fields are strings, as supplied by a validated CSV header and a complete row.

```python
def read_record(row):
    roll = row["roll"].strip()
    if not (len(roll) == 3 and roll.isascii() and roll.isdigit()):
        raise ValueError("Expected a three-digit roll number")

    text = row["score"].strip()
    score = None
    if text:
        if not (text.isascii() and text.isdigit()):
            raise ValueError("Expected a whole-number score")
        score = int(text)
        if not 0 <= score <= 100:
            raise ValueError("Score outside 0 to 100")

    choices = {"yes": True, "no": False, "": None}
    answer = row["present"].strip().casefold()
    if answer not in choices:
        raise ValueError("Expected yes, no or an empty field")

    return roll, score, choices[answer]

print(read_record({"roll": "007", "score": "0", "present": " NO "}))
print(read_record({"roll": "008", "score": "", "present": ""}))
```

The returned tuples are `('007', 0, False)` and `('008', None, None)`. A reader can now distinguish an assessed learner who received zero from a learner awaiting assessment. The attendance flag can independently represent absence or pending information.

Notice that the condition `if text` executes for the string "0". Conversion then produces integer zero. Replacing that step with a truthiness check on the converted integer would change the meaning. Always decide whether the check applies to the original field or the interpreted value.

## Interview follow-up and test cases

**Why avoid silently replacing every missing number with zero?** A class with marks 80, zero and one pending grade has two assessed learners. Their average is 40. Replacing the missing mark with zero changes the denominator to three and lowers the reported average to about 26.67. An apparently convenient default changes the educational meaning of the report.

| Change one input at a time | Expected result | Reason |
| --- | --- | --- |
| Roll becomes 07 | Reject | The ID must contain three digits |
| Score becomes 100 | Accept | The upper boundary is inclusive |
| Score becomes 100.5 | Reject | The input contract requires whole marks |
| Attendance becomes YES | Accept as True | The importer normalises letter case |
| Attendance becomes maybe | Reject | An unknown answer cannot be interpreted as no |

Try extending the importer to accept an excused absence. A boolean plus None already carries three meanings. Once the field needs four named outcomes, consider an explicit status vocabulary such as present, absent, excused and pending. This is a good point to revisit the data model before adding another flag that could contradict the first one.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Variables and Data Types** | A roll number loses its zeroes | Keep identifiers as text throughout the import |
| [Python Setup and Running Scripts](/notes/python-full-stack/python-setup-and-running-scripts/) | Editor imports fail | Compare sys.executable before changing installed packages |
| [Python Operators and Precedence](/notes/python-full-stack/python-operators-and-precedence/) | A denominator can be zero | Guard the calculation before evaluating either division |

## Interview question

**Why does a zero mark disappear?**

A truthiness filter drops every falsy value. An explicit missing-value check keeps valid zeroes.

## Practice exercise

Replace None with False to represent confirmed absence. Write a display function that distinguishes pending, absent and present.

### Check your solution

A missing value gives pending, the boolean False gives absent and True gives present. Check for None first so the two negative-looking inputs remain distinguishable.

## Key takeaways

- Keep identifiers as text throughout the import.
- A variable binds a name to an object whose type determines which operations make sense.

**Next:** [Python Operators and Precedence](/notes/python-full-stack/python-operators-and-precedence/).
