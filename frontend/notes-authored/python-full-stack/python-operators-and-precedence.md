---
title: Python Operators and Precedence
description: Practise Python operators and precedence with worked examples for division, comparisons, short-circuit logic, bitwise flags and a tested review planner.
---
## The idea in one sentence

**Arithmetic computes quantities, comparisons express relationships, logical operators combine conditions and bitwise operators inspect individual bits.**

## A practical example

A mentor has seventeen submissions to review in groups of five. An independent permission mask determines whether the reviewer can publish results.

**Study focus** — `Operators: arithmetic, comparison, logical, bitwise`

Use Python 3.11 or later in a local practice environment.

```python
count, size = 17, 5
flags = 5
print(count // size, count % size)
print(size > 0 and count / size > 3)
print(bool(flags & 4))
```

## How it works

Three complete groups leave two submissions. The comparison succeeds because 3.4 exceeds three. Binary 101 shares the 100 bit with four.

### A closer look

For negative operands, floor division rounds toward negative infinity. Dividing minus seven by three gives a quotient of minus three and a remainder of two. Reconstructing the original number as three times minus three plus two verifies the rule. This matters when bucketing timestamps before an epoch. Parenthesise permission-mask comparisons so the intended grouping is clear even to a reader who has forgotten precedence.

## Start with the answer your application needs

A review coordinator asks how many groups are required for seventeen submissions. Three is the number of complete groups of five. Four is the number of review slots the coordinator needs to reserve if every submission must be reviewed. The same numbers produce different correct answers because the questions differ.

| Question | Expression | Result |
| --- | --- | --- |
| How many groups as a fraction? | `17 / 5` | 3.4 |
| How many full groups? | `17 // 5` | 3 |
| How many submissions remain? | `17 % 5` | 2 |
| How many slots cover everyone? | `(17 + 5 - 1) // 5` | 4 |
| How many places remain empty? | `4 * 5 - 17` | 3 |

The fourth row uses integer ceiling division for a nonnegative count and a positive group size. Add one less than the group size before using floor division. To see why that works, try an exact multiple and then a number one larger.

```python
size = 5
for count in (0, 1, 5, 6, 10, 17):
    full, leftover = divmod(count, size)
    slots = (count + size - 1) // size
    print(count, full, leftover, slots)
```

```text
0 0 0 0
1 0 1 1
5 1 0 1
6 1 1 2
10 2 0 2
17 3 2 4
```

For five submissions, adding four produces nine. Nine divided into full groups of five still gives one. For six submissions, adding four produces ten and the result becomes two. The extra slot appears precisely when the first group runs out of space.

An alternative uses the remainder directly. Start with the number of complete groups and add one when leftover is positive. When teaching a business rule to someone who has never seen ceiling division, the second version may be easier to explain. Both approaches avoid converting a large integer to a floating-point number.

## Trace precedence without memorising a long chart

Precedence tells Python which operations bind together. Associativity resolves how operators at the same level are grouped. Evaluation order concerns when the component expressions run. These questions become easier when you rewrite a long expression into named intermediate results.

Consider three assignments worth ten points each and a bonus worth five points. A learner earns the bonus once for the entire set. Compare the following two scores.

```python
assignments = 3
points = 10
bonus = 5
print(assignments * points + bonus)
print(assignments * (points + bonus))
```

The first expression produces 35. The second gives 45 because the bonus is inside the value multiplied by three. Both are valid Python. Neither raises an exception that tells you which grading policy the teacher intended. A test using more than one assignment makes the difference visible.

| Relative order in this selection | Operators | Example |
| --- | --- | --- |
| Grouping | Parentheses | `(2 + 3) * 4` gives 20 |
| Exponentiation | `**` | `2 ** 3 ** 2` gives 512 |
| Multiplication and division | `*`, `/`, `//`, `%` | `12 // 5 * 3` gives 6 |
| Addition and subtraction | `+`, `-` | `10 - 3 - 2` gives 5 |
| Shifts | `<<`, `>>` | `1 << 2` gives 4 |
| Bitwise operations | AND, XOR, OR | AND binds more tightly than XOR and OR |
| Comparisons | Equality, ordering, membership, identity | `1 < 2 < 3` gives True |
| Boolean operations | `not`, `and`, `or` | Negation binds most tightly among these three |

Exponentiation groups from the right. Two raised to the power of three squared gives two raised to nine. Adding parentheses around two cubed first would give eight squared, or 64. Unary minus has an important interaction with exponentiation. The value of `-2 ** 2` is negative four, while `(-2) ** 2` is positive four. A negative power on the right is also legal, so `2 ** -2` gives 0.25.

## Compare values, ranges and membership

Suppose students can submit scores from zero through one hundred and only two course codes are currently supported. A chained comparison expresses the complete interval in the same order you might draw it on a number line.

```python
score = 75
course = "PY"
print(0 <= score <= 100)
print(course in {"PY", "SQL"})
print("P" in "PY")
print("P" in {"PY", "SQL"})
```

The outputs are True, True, True and False. Membership in a string checks for a substring. Membership in a set checks for an entire element. A catalogue of permitted course codes therefore needs a collection of distinct values. Searching a single concatenated string can accidentally accept a fragment of a valid code.

In a chain such as `low <= measure() <= high`, the middle expression runs only once. That matters if the measurement changes between calls or requires a database request. The second comparison is skipped when the first one fails. For readability, store a complicated measurement in a named variable before testing its range.

## See the difference between a condition and a returned value

The operators and and or can return one of their operands. They do not always manufacture a boolean. That behaviour makes fallback expressions compact, but an apparently harmless fallback can replace a legitimate value.

```python
for score in (None, 0, 45):
    shortcut = score or "pending"
    precise = "pending" if score is None else score
    print(repr(score), shortcut, precise)
```

The zero row prints `0 pending 0`. The shortcut selects the text because zero is falsy. The conditional expression preserves the score because it checks specifically for missing data. Use the shortcut only when every falsy input really should receive the same replacement.

Short-circuit evaluation can also protect an operation that has a precondition. Consider a course for which no classes have been scheduled yet.

```python
def eligible(attended, scheduled):
    return scheduled > 0 and attended / scheduled >= 0.75

print(eligible(9, 12))
print(eligible(0, 0))
```

The first call returns True. The second returns False because the left condition fails before division. A production attendance report may need a distinct pending state for the second case. Returning False is a policy choice in this example. Also validate that the counts are nonnegative and that attendance never exceeds scheduled sessions before accepting external records.

## Understand bits by building a display preference

Imagine a reader with three independent interface settings. Give each setting a separate power of two so combinations never overlap.

| Setting | Decimal | Three-bit representation |
| --- | --- | --- |
| Large type | 1 | 001 |
| Dark background | 2 | 010 |
| Show examples | 4 | 100 |

```python
LARGE = 1 << 0
DARK = 1 << 1
EXAMPLES = 1 << 2

settings = LARGE | EXAMPLES
print(f"{settings:03b}")
print(bool(settings & DARK))
settings |= DARK
print(f"{settings:03b}")
settings &= ~LARGE
print(f"{settings:03b}")
settings ^= EXAMPLES
print(f"{settings:03b}")
```

The initial OR combines the first and third bits to give 101. Testing the middle bit returns False. Enabling dark mode changes the pattern to 111. Clearing large type leaves 110. Toggling examples changes the final pattern to 010.

Setting a bit twice with OR leaves it enabled. Toggling a bit twice with XOR restores the original state. That difference matters when a button click is repeated or an event is delivered twice. For a preference form where the user selects an explicit state, an operation that sets or clears the bit is usually easier to reason about than an operation that blindly toggles it.

**Interview follow-up. How do you check that every requested flag is present?** Build the required mask and compare the masked result with that whole mask. A truthiness test on the masked result answers whether any required bit is present. When a reader requires both large type and dark mode, settings containing only large type must fail the stricter check.

## Build and test the review planner

The coordinator needs complete groups, leftover submissions and the total number of review slots. Separate validation from calculation so the mathematical assumptions are explicit.

```python
def plan(count, size):
    if type(count) is not int or type(size) is not int:
        raise TypeError("Use whole-number counts")
    if count < 0 or size <= 0:
        raise ValueError("Invalid count or group size")
    full, remaining = divmod(count, size)
    slots = full + int(remaining > 0)
    return full, remaining, slots

assert plan(0, 5) == (0, 0, 0)
assert plan(5, 5) == (1, 0, 1)
assert plan(6, 5) == (1, 1, 2)
assert plan(17, 5) == (3, 2, 4)

for count in range(51):
    for size in range(1, 11):
        full, remaining, slots = plan(count, size)
        assert full * size + remaining == count
        assert 0 <= remaining < size
        assert slots * size >= count
        assert slots == 0 or (slots - 1) * size < count
print("510 combinations checked")
```

The last two assertions establish both sufficiency and minimality. Enough slots must exist to cover every submission, and removing a slot must make the plan insufficient whenever a slot exists. An implementation that always added one extra slot would pass a capacity-only test. It fails the minimality check on exact multiples.

Use assertions for these practice tests and explicit exceptions for input validation. Python can omit assertions during optimised execution. A rule that must always reject an invalid group size should remain active regardless of how the process was launched.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Operators and Precedence** | A denominator can be zero | Guard the calculation before evaluating either division |
| [Python Variables and Data Types](/notes/python-full-stack/python-variables-and-data-types/) | A roll number loses its zeroes | Keep identifiers as text throughout the import |
| [Python Strings and Slicing](/notes/python-full-stack/python-strings-and-slicing/) | Suffix length varies | Split on the delimiter instead of a fixed position |

## Interview question

**Why check size first?**

The right operand of and is skipped when the left is false. Division in an earlier statement still needs its own guard.

## Practice exercise

Predict the outputs for size eight and flags three. Then guard both divisions against a zero group size.

### Check your solution

Seventeen divided into groups of eight gives two full groups and one extra. The ratio test fails and the four-bit mask is absent in three.

## Key takeaways

- Guard the calculation before evaluating either division.
- Arithmetic computes quantities, comparisons express relationships, logical operators combine conditions and bitwise operators inspect individual bits.

**Next:** [Python Strings and Slicing](/notes/python-full-stack/python-strings-and-slicing/).
