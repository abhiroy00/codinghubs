---
title: Python if, elif and else
description: Write Python if, elif and else conditions for a scholarship decision. Practise truthiness, guard clauses, nested rules and tests for exact grade boundaries.
---
## The idea in one sentence

**An if chain chooses the first true branch and skips every later alternative.**

## A practical example

A scholarship policy awards distinction from 85 and a pass from 50. Checking the lower threshold first would hide every distinction.

**Study focus** — `Conditional statements: if / elif / else`

Use Python 3.11 or later in a local practice environment.

```python
def grade(score):
    if not 0 <= score <= 100:
        return "invalid"
    if score >= 85:
        return "distinction"
    elif score >= 50:
        return "pass"
    else:
        return "retry"
print([grade(x) for x in (49, 50, 85, 101)])
```

## How it works

The four outcomes are retry, pass, distinction and invalid. The first return protects the later policy from impossible scores.

### A closer look

A threshold table is easiest to verify in pairs. For a boundary at 50 try 49 and 50. For a boundary at 85 try 84 and 85. If fractional marks are valid, include 84.99 and specify whether rounding happens before classification. Two instructors can obtain different grades from the same score when one rounds first. Write the agreed order into a test.

## Turn a written policy into a decision table

A simple grade chart can hide several decisions. Does a missing submission count as a failed attempt? Can a teacher enter a mark above one hundred? If the marks include decimals, does 84.99 become 85 before the classification? A programmer who starts with a few comparisons can accidentally choose these policies without realising it.

For this exercise, use the recorded mark without rounding. A missing submission is pending. A numeric score outside the closed interval from zero to one hundred is invalid. A valid score belongs to exactly one outcome. Put the most important exceptions before the ordinary grade bands.

| Input | Rule that should decide | Outcome |
| --- | --- | --- |
| None | No submitted score | Pending |
| Negative one | Below the minimum | Invalid |
| Zero | Valid but below 50 | Retry |
| 50 | Lower bound included | Pass |
| 84.99 | Still below distinction | Pass |
| 85 | Distinction begins here | Distinction |
| 100 | Maximum included | Distinction |
| 101 | Above the maximum | Invalid |

One way to read this table is to imagine an assistant working down a checklist and stopping at the first matching row. After checking for invalid data, ask the narrowest qualifying question first. The set of scores at least 85 lies entirely inside the set of scores at least 50. If the broader test comes first, it consumes every distinction candidate.

## Follow the path through an if chain

Predict how often the following program prints a message beginning with Checking. Run it for a distinction, a pass and a retry. The function is deliberately noisy so you can see which questions Python actually asks.

```python
def at_least(score, threshold):
    print("Checking", threshold)
    return score >= threshold

def classify(score):
    if at_least(score, 85):
        return "distinction"
    elif at_least(score, 50):
        return "pass"
    else:
        return "retry"

for score in (92, 61, 38):
    print("Score", score)
    print(classify(score))
```

For 92 the first comparison succeeds. Neither the second condition nor its return statement runs. For 61 the first comparison fails and the second succeeds. For 38 both comparisons fail, so the final else provides the outcome. Across three calls Python evaluates five threshold checks. The final else has no condition of its own.

Changing the second elif to a separate if can sometimes leave the output unchanged when every successful branch immediately returns. That does not mean the two structures are interchangeable in all programs. Replace those returns with print statements or list updates and the distinction becomes visible.

## Independent rules versus exclusive choices

Consider the same learner receiving a grade and qualifying for several forms of support. The certificate requires a passing score. A merit badge requires distinction. A travel allowance requires attending in person. A learner can qualify for all three.

```python
def benefits(score, classroom):
    awards = []
    if score >= 50:
        awards.append("certificate")
    if score >= 85:
        awards.append("merit badge")
    if classroom:
        awards.append("travel allowance")
    return awards

print(benefits(90, True))
print(benefits(60, False))
print(benefits(40, True))
```

The first output contains all three awards. The second contains only a certificate. The third contains a travel allowance even though the score is below the pass threshold. That last result follows the rule exactly as written. If the institution requires a pass for travel support, change the travel condition to `classroom and score >= 50` and update the expected result.

This example shows why a written test is useful during policy review. Seeing a concrete outcome can reveal an unstated requirement that a general phrase such as eligible learners would leave ambiguous.

## Handle missing data before comparing values

Comparing None with an integer using a numeric ordering operation raises TypeError. A guard clause handles a special case early and removes it from the rest of the function. The following implementation accepts built-in integers and floats while rejecting booleans, strings and other representations.

```python
def grade_checked(score):
    if score is None:
        return "pending"
    if type(score) not in (int, float):
        return "invalid"
    if not 0 <= score <= 100:
        return "invalid"
    if score >= 85:
        return "distinction"
    if score >= 50:
        return "pass"
    return "retry"

for value in (None, False, "75", 0, 84.99, 85, float("nan")):
    print(repr(value), grade_checked(value))
```

```text
None pending
False invalid
'75' invalid
0 retry
84.99 pass
85 distinction
nan invalid
```

The explicit type check follows this exercise's input contract. A real application that uses Decimal for exact marks can include that type through a deliberate policy. If a browser supplies "75" as text, parse it at the form boundary. The grading function can then remain focused on validated numeric values and missing scores.

The last input is a floating-point value meaning not a number. It fails the positive range test. A different condition written as `score < 0 or score > 100` would miss that case because neither comparison is true for NaN. Choosing the valid range directly makes the intended condition easier to review.

## Combine rules with short-circuit evaluation

A learner receives a project certificate when both attendance and assessment requirements are met. A mentor-approved exemption can replace the attendance requirement but cannot replace a passing score. Write the policy in small named parts before turning it into one expression.

```python
def certificate(score, attended, scheduled, exemption):
    passed = score >= 50
    enough_classes = scheduled > 0 and 4 * attended >= 3 * scheduled
    attendance_ok = enough_classes or exemption
    return passed and attendance_ok

print(certificate(70, 9, 12, False))
print(certificate(70, 8, 12, True))
print(certificate(40, 8, 12, True))
```

The first two calls return True and the third returns False. Assume all counts have already been checked and exemption is a boolean. The second learner satisfies the exception. The third learner cannot receive the certificate because the score requirement still applies.

If you wrote `passed and enough_classes or exemption`, Python would group the and expression first. Any approved exemption would then make the entire result true. The third case exposes this error. In a test suite, include at least one example where an exception is present but another mandatory requirement is missing.

## Use indentation to identify the owner of else

In Python, indentation is part of program structure. A nested condition can test a detail only after a broader condition succeeds. In the next example an authenticated visitor might still have no enrolment.

```python
def landing_page(signed_in, enrolled):
    if signed_in:
        if enrolled:
            return "open lesson"
        else:
            return "show enrolment options"
    else:
        return "show login"

print(landing_page(True, False))
print(landing_page(False, True))
```

The first result is show enrolment options. The second is show login. A stale enrolment flag cannot cause the second branch to open a lesson. This function selects presentation only. A server serving private material must independently verify the current account and its access.

An alternative is to return show login immediately for a signed-out visitor, then return show enrolment options for a missing enrolment. The remaining path opens the lesson. Both forms are readable at two levels. Several more nested levels often justify extracting named predicates or using earlier returns.

## Build a boundary test suite

Run this block after grade_checked in the same file. Each tuple gives an input and its required result. When an assertion fails, the message reports the exact case to inspect.

```python
cases = [
    (None, "pending"), (-1, "invalid"), (0, "retry"),
    (49.99, "retry"), (50, "pass"), (84.99, "pass"),
    (85, "distinction"), (100, "distinction"),
    (100.01, "invalid"), (True, "invalid"),
]
for value, expected in cases:
    actual = grade_checked(value)
    assert actual == expected, (value, expected, actual)
print("Passed", len(cases), "cases")
```

A correct run reports ten cases. Change the distinction comparison temporarily from greater than or equal to strictly greater than. The equality case should fail. Restore the original condition and repeat for the pass boundary. This experiment demonstrates that the tests detect two plausible mistakes instead of merely executing the function.

**Interview follow-up. When is a conditional expression clearer?** A short choice such as `label = "Open" if remaining > 0 else "Full"` gives a name to one of two simple values. When a decision needs several checks, logging or a detailed explanation for the learner, ordinary statements make each path easier to inspect.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python if, elif and else** | Top marks get an ordinary pass | Put the highest qualifying threshold first |
| [Python Collections and Lookups](/notes/python-full-stack/python-collections-and-lookups/) | An older event arrives late | Compare timestamps instead of trusting arrival order |
| [Python for and while Loops](/notes/python-full-stack/python-for-and-while-loops/) | An empty scan enters the list | Use continue instead of an empty pass branch |

## Interview question

**When should conditions be independent?**

A learner may qualify for both a certificate and a travel grant. Two independent checks allow both actions.

## Practice exercise

Add a missing-score outcome before numeric comparison. Test None, zero, 84.99 and exactly 100.

### Check your solution

None should produce pending, zero should produce retry, 84.99 should pass and 100 should qualify for distinction under the original thresholds without rounding.

## Key takeaways

- Put the highest qualifying threshold first.
- An if chain chooses the first true branch and skips every later alternative.

**Next:** [Python for and while Loops](/notes/python-full-stack/python-for-and-while-loops/).
