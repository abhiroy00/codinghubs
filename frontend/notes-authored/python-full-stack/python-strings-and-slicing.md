---
title: Python Strings and Slicing
description: Learn Python string indexing, slicing, f-strings and text methods by building a ticket parser. Test invalid IDs, preserve leading zeroes and handle Unicode.
---
## The idea in one sentence

**Strings are immutable sequences whose slices include the start position and stop before the end position.**

## A practical example

A support portal accepts ticket labels with spaces and mixed case. Keep the original text for display while deriving a consistent lookup key.

**Study focus** — `Strings: slicing, formatting (f-strings), methods`

Use Python 3.11 or later in a local practice environment.

```python
raw = "  del-0042  "
key = raw.strip().upper()
print(key[:3], key[-4:])
print(f"Ticket {key[4:]} in {key[:3]}")
```

## How it works

The first line displays DEL and 0042. Index three holds the hyphen, so slicing from four preserves the leading zeroes. Each transformation returns a string.

### A closer look

Python counts Unicode code points when slicing a string. A visible character can consist of several code points, so cutting a learner's name at a fixed index can split a combined character. For structured IDs first establish a restricted alphabet and exact format. For display names keep the full original and let the interface handle visual truncation. Use casefold for language-independent comparisons where simple lowercasing is insufficient.

## Draw the boundaries before you slice

Write the ticket identifier DEL-0042 on paper. Draw a small vertical line before each character and another after the last character. Number these boundaries from zero to eight. A slice takes everything between two boundaries. The boundary at the right end is excluded, so neighbouring slices can meet without overlapping.

```text
Boundary    0   1   2   3   4   5   6   7   8
Character     D   E   L   -   0   0   4   2
Index         0   1   2   3   4   5   6   7
From end     -8  -7  -6  -5  -4  -3  -2  -1
```

The distinction between selecting one character and selecting a range is important. Indexing asks for a particular character to exist. Slicing asks for the part of a range that is available. An empty slice therefore returns an empty string, while an invalid index raises IndexError.

```python
ticket = "DEL-0042"
print(ticket[0], ticket[-1])
print(ticket[:3], ticket[3:4], ticket[4:])
print(ticket[8:12] == "")
print(ticket[:4] + ticket[4:] == ticket)
```

The first line prints D and 2. The second separates the city, the separator and the serial number. Both comparisons are true. A useful test for split points is to reconstruct the original string by concatenating the two adjacent pieces. Even a split at the beginning or end satisfies that property.

### What the third slice argument changes

The general form is `text[start:stop:step]`. A positive step moves toward larger indexes and a negative step moves toward smaller ones. With a negative step the default start and stop also change. Work through the actual positions to predict a result instead of trying to reverse a partially completed slice in your head.

| Expression on ABCDEF | Positions visited | Result |
| --- | --- | --- |
| `text[1:5:2]` | 1, 3 | BD |
| `text[5:1:-1]` | 5, 4, 3, 2 | FEDC |
| `text[::-1]` | 5 through 0 | FEDCBA |
| `text[1:5:-1]` | None | Empty string |
| `text[-3:]` | 3, 4, 5 | DEF |

A zero step raises ValueError because the position could never advance. Another subtle case is `text[5:-1:-1]`. The explicit stop of minus one refers to the final character, exactly where this slice begins. That produces an empty result. Omitting the stop entirely lets the reverse traversal continue past the first character.

## Immutability and rebuilding text

A support agent notices that ticket DEL-0042 was filed under the wrong campus. Assigning a new character into the old string fails because a string is immutable. Construct a corrected value and keep the original as part of the audit record.

```python
original = "DEL-0042"
corrected = "BLR" + original[3:]
print(original, corrected)
print(original.replace("DEL", "BLR", 1))
```

Both techniques produce BLR-0042 for this input. However, replace searches for the specified substring wherever it occurs. If a structured record contains the same letters in a comment, replacing all occurrences can change unrelated text. Limit the operation to the intended field first. When a prefix is optional, removeprefix expresses a different intention from strip.

```python
label = "ID-DIDI"
print(label.removeprefix("ID-"))
print(repr(label.strip("ID-")))
```

The first result is DIDI. The second is the empty string. Strip treats its argument as a set of characters to remove repeatedly from both ends. Every character in this example belongs to that set. Use strip without an argument to remove ordinary surrounding whitespace, and use removeprefix or removesuffix to remove a specific known sequence.

## Split a record without losing information

An incoming support record contains three fields. The last is an unrestricted description that may itself contain punctuation. The following exercise assumes that a colon cannot appear in the first two fields.

```python
line = "DEL-0042:open:Login failed: code expired"
print(line.split(":"))
print(line.split(":", 2))
print(line.partition(":"))
```

The unrestricted split produces four pieces. Splitting at most twice leaves the description intact in the third position. Partition always produces three values consisting of the text before the first separator, the separator itself and the remaining text. When the separator is missing, the middle and last values are empty. A caller can inspect the middle value before assuming the rest exists.

For records with quoted fields and embedded separators, a real CSV parser follows quoting and escape rules. These string methods work best when the input contract is simple and explicit. The [file handling lesson](/notes/python-full-stack/python-text-csv-and-json-files/) includes a quoted course title containing a comma.

## Make the ticket contract explicit

The team changes the ticket format. A campus may now contain two to five ASCII letters. The serial must contain exactly four ASCII digits. Accept surrounding whitespace and mixed case, but reject an internal space, an additional hyphen or a missing component. Keep the serial as text.

```python
def parse_ticket(raw):
    if not isinstance(raw, str):
        raise TypeError("Ticket must be text")
    campus, separator, serial = raw.strip().partition("-")
    if not separator:
        raise ValueError("Missing separator")
    if not (2 <= len(campus) <= 5 and campus.isascii()
            and campus.isalpha()):
        raise ValueError("Invalid campus")
    if not (len(serial) == 4 and serial.isascii()
            and serial.isdigit()):
        raise ValueError("Invalid serial")
    return campus.upper(), serial

print(parse_ticket("  del-0042 "))
print(parse_ticket("noida-0003"))
```

The two results are `('DEL', '0042')` and `('NOIDA', '0003')`. Notice the order of operations. The original campus is checked against its alphabet before case conversion. The parser validates the format of a location code. It cannot establish that an actual campus uses the code. Add a lookup against the approved campus catalogue if that is also a requirement.

### Test invalid inputs systematically

Place the next example below the parser in the same file. Every row changes a single property of a valid identifier. The final branch makes an accidental acceptance visible.

```python
invalid = ["D-0042", "DEL0042", "DE L-0042",
           "DEL-42", "DEL-0042-7", "DEL-१२३४"]
for candidate in invalid:
    try:
        parse_ticket(candidate)
    except ValueError as error:
        print(candidate, error)
    else:
        raise AssertionError(candidate)
```

The final serial consists of valid decimal digits in the Devanagari script. The identifier contract in this particular system requires ASCII for interoperability. The isdigit method alone would accept those digits. This restriction belongs only to the machine-readable ID. A student's name and support message should preserve the language and script they use.

## Format a readable terminal report

A reviewer wants aligned columns and an optional note. A format specification inside an f-string controls padding, alignment and precision. Formatting affects the resulting display string and leaves the original variables available for calculations.

```python
records = [("DEL", "0042", 9.5), ("NOIDA", "0003", 12)]
lines = []
for campus, serial, minutes in records:
    lines.append(f"{campus:<6} {serial:>4} {minutes:6.1f} min")
print("\n".join(lines))
```

```text
DEL    0042    9.5 min
NOIDA  0003   12.0 min
```

The campus is left aligned in a minimum width of six. The serial is right aligned and the elapsed minutes use one decimal place. A long value can exceed a minimum field width. If a fixed-width export must reject oversized fields, validate them explicitly before formatting. For a large number of records collect the pieces and use join, or write each line to a stream when retaining the whole report is unnecessary.

## Interview follow-up on Unicode and searching

**Why can two visually identical names fail an equality comparison?** A character with an accent can have a single code point or a base letter followed by a combining mark. The visible output may look identical while the stored sequences differ.

```python
import unicodedata

first = "Café"
second = "Cafe\u0301"
print(len(first), len(second), first == second)
print(first == unicodedata.normalize("NFC", second))
```

The first line reports lengths four and five with a false equality comparison. The final line prints True. For a search feature, define a consistent normalisation and case-handling rule for both the query and searchable values. Preserve the person's original spelling separately for display. A search match can suggest a potential duplicate, but a matching name alone cannot establish that two student accounts belong to the same person.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Strings and Slicing** | Suffix length varies | Split on the delimiter instead of a fixed position |
| [Python Operators and Precedence](/notes/python-full-stack/python-operators-and-precedence/) | A denominator can be zero | Guard the calculation before evaluating either division |
| [Python Collections and Lookups](/notes/python-full-stack/python-collections-and-lookups/) | An older event arrives late | Compare timestamps instead of trusting arrival order |

## Interview question

**Why can a short label escape detection?**

Slices clip to available length. Accessing a single missing position instead raises IndexError.

## Practice exercise

Handle variable-length city names by partitioning at a hyphen. Reject a missing separator and preserve the numeric suffix as text.

### Check your solution

Partitioning DELHI-0042 should give DELHI as the prefix and 0042 as the suffix. An empty separator result is evidence that the expected delimiter was absent.

## Key takeaways

- Split on the delimiter instead of a fixed position.
- Strings are immutable sequences whose slices include the start position and stop before the end position.

**Next:** [Python Collections and Lookups](/notes/python-full-stack/python-collections-and-lookups/).
