---
title: Python Regular Expressions
description: Write Python regular expressions for certificate IDs. Compare fullmatch, search and finditer, practise capture groups and test ASCII and Unicode edge cases.
---
## The idea in one sentence

**A regular expression describes a text pattern and a match object exposes the parts that satisfied it.**

## A practical example

Certificate IDs must contain a campus prefix, a hyphen and exactly four ASCII digits. Searching for a valid substring would accept unwanted surrounding text.

**Study focus** — `Regular expressions (re module)`

Use Python 3.11 or later in a local practice environment.

```python
import re
pattern = re.compile(r"([A-Z]{2})-([0-9]{4})")
for item in ["DL-0012", "DL-12", "DL-0012!"]:
    match = pattern.fullmatch(item)
    print(match.groups() if match else "invalid")
```

## How it works

Only the first input matches. Its groups preserve DL and 0012 as strings. The quantifiers demand exact lengths and the raw string keeps regex escapes readable.

### A closer look

Use named groups when several fields make numeric positions hard to remember. A campus group can be accessed by its label even after another group is added. Apply any length limit before complex processing. For simple fixed separators, partition and explicit checks may produce clearer errors than one large pattern. Separate a syntactically valid campus code from the list of campuses actually supported.

## Translate a written format into smaller rules

Imagine a certificate office receives IDs in email subjects, spreadsheet cells and printed receipts. The canonical identifier consists of two uppercase English letters, an ordinary hyphen and four ASCII digits. The office has two jobs. It must reject malformed IDs in a database import and find possible IDs embedded in longer support messages. The pattern describing the identifier can be similar, but the operation used to apply it changes.

Start with a valid example and write down which characters can vary. In DL-0042 the first two positions are letters. The third character is fixed. The final four characters are digits, including two leading zeroes. The serial is an identifier and should remain text when extracted.

| Pattern fragment | Meaning | Example matched |
| --- | --- | --- |
| `[A-Z]` | One uppercase ASCII letter | D |
| `[A-Z]{2}` | Exactly two uppercase ASCII letters | DL |
| `-` | A literal hyphen outside a character class | - |
| `[0-9]{4}` | Exactly four ASCII digits | 0042 |
| `(?P<campus>[A-Z]{2})` | Give the two-letter group a name | DL |

A regular expression describes a language of possible strings. Matching the pattern only confirms membership in that language. An office still needs to check whether a particular ID was issued, whether its campus exists and whether the document is current. Keep those database and policy checks separate from syntax recognition.

## Compare match, search and fullmatch

All three operations can return a match object or None. Their difference concerns where a match may begin and what text may remain outside it. Predict the results for a valid ID, an ID with a trailing word and an ID surrounded by other text.

```python
import re

pattern = re.compile(r"[A-Z]{2}-[0-9]{4}")
samples = ["DL-0042", "DL-0042 copy", "Receipt DL-0042"]
for value in samples:
    print(value, bool(pattern.match(value)),
          bool(pattern.search(value)), bool(pattern.fullmatch(value)))
```

| Input | match | search | fullmatch |
| --- | --- | --- | --- |
| DL-0042 | True | True | True |
| DL-0042 copy | True | True | False |
| Receipt DL-0042 | False | True | False |

Match begins at the start of the string and can leave trailing text. Search scans for a matching location. Fullmatch requires the entire supplied value to satisfy the expression. It is the clearest choice when validating one spreadsheet cell after any deliberate normalisation.

A pattern used with search can find an identifier-looking substring inside a longer invalid token. Searching DL-00421 for a four-digit suffix can return DL-0042 and silently leave the extra digit. Extraction needs deliberate boundaries as well as a correct internal shape.

## Understand raw strings and character classes

Python interprets escapes inside ordinary string literals before a regular expression engine sees them. A raw string keeps backslashes available to the expression parser in common patterns. For example, a raw word boundary uses the spelling `r"\b"`. An ordinary string with that same single backslash represents a backspace character instead.

```python
import re

print(bool(re.search(r"\bSQL\b", "Learn SQL today")))
print(bool(re.search(r"\bSQL\b", "Learn SQLAlchemy today")))
print(bool(re.fullmatch(r"\d{4}", "१२३४")))
print(bool(re.fullmatch(r"[0-9]{4}", "१२३४")))
```

The expression for SQL succeeds when it appears as a separate word. It fails inside SQLAlchemy. The decimal digit shorthand in a Unicode string can recognise decimal characters from several writing systems. The explicit range zero through nine limits this field to ASCII. Decide the appropriate character set from the business requirement. Names and free-text descriptions should not inherit restrictions designed for machine-readable codes.

The dot normally matches a single character other than a newline. A literal dot such as the separator in a filename extension needs escaping or a suitable character class. A hyphen inside a class can specify a range. Write it at a safe edge or escape it when you mean the literal symbol. Prefer a simple pattern that colleagues can explain one fragment at a time.

## Extract named fields with a compiled pattern

An educator wants a report grouped by campus with the serial preserved exactly. Named groups avoid scattering numeric positions through the program. A noncapturing group is useful when alternatives belong together but the surrounding code does not need an additional result field.

```python
import re

certificate = re.compile(
    r"(?P<campus>DL|UP)-(?P<serial>[0-9]{4})"
)

def parse_id(value):
    match = certificate.fullmatch(value)
    if match is None:
        raise ValueError("Expected DL or UP and four digits")
    return match.groupdict()

print(parse_id("DL-0007"))
print(parse_id("UP-0450"))
```

The first dictionary has campus DL and serial 0007. The second has campus UP and serial 0450. Group zero would provide the complete matched identifier, while a named group selects only its corresponding part. Calling group on None raises an attribute error, so handle the no-match case before extraction.

An explicit alternation works for two stable codes. If the institution frequently creates new campuses, use a general two-letter expression and validate the extracted code against an approved data source. That avoids editing a pattern each time a new campus appears.

## Find several IDs and keep their positions

A coordinator may need to highlight every candidate in a support message. Finditer yields match objects so each result carries its span. An explicit boundary rule below excludes adjacent word characters on either side while allowing punctuation such as a comma or period.

```python
import re

finder = re.compile(r"(?<!\w)(?:DL|UP)-[0-9]{4}(?!\w)")
message = "Check DL-0007, UP-0450 and DL-00071."
for match in finder.finditer(message):
    start, end = match.span()
    print(match.group(), start, end)
    assert message[start:end] == match.group()
```

The first two candidates are returned. The third has an extra digit immediately following the four-digit sequence, so the right boundary fails. The start index is inclusive and the end index is exclusive. This matches the slicing convention from [Python strings and slicing](/notes/python-full-stack/python-strings-and-slicing/).

Findall is convenient when only the values are needed. Its result shape depends on capture groups. With no capturing groups it returns complete matched strings. With one it returns the captured portions. Several groups produce tuples. Choose finditer when you need both full values and fields without changing how the caller unpacks results.

## Replace text without changing unrelated content

For a classroom demonstration, replace each recognised identifier in a message with its campus and a hidden serial. Use a callback so the replacement can inspect each match separately.

```python
def hide_serial(match):
    return match.group()[:2] + "-XXXX"

redacted, count = finder.subn(hide_serial, message)
print(redacted)
print(count)
assert count == 2
```

The result still contains DL-00071 because it did not satisfy the candidate rule. This illustrates why replacing a known pattern cannot guarantee that arbitrary messages are free from personal information. Use fictional records for demonstrations and avoid logging unreviewed private messages.

## Write a small regression suite

```python
cases = {
    "DL-0001": True,
    "UP-9999": True,
    "XX-1234": False,
    "dl-1234": False,
    " DL-1234": False,
    "DL-1234\n": False,
    "DL-１２３４": False,
    "UP-12345": False,
}
for value, valid in cases.items():
    assert bool(certificate.fullmatch(value)) == valid, repr(value)
print("Checked", len(cases), "certificate inputs")
```

The tests intentionally reject surrounding whitespace. If the import policy permits accidental spaces, normalise a copy before checking it and retain the raw value for an authorised review. Keep the raw-input tests and normalised-input tests in separate groups so a future maintainer understands which layer accepts whitespace.

**Interview follow-up. When would you skip regular expressions?** A single fixed prefix is often clearer with startswith. A one-time split at a delimiter can use partition. Quoted CSV fields and nested JSON have dedicated parsers. Reach for a regular expression when the shape of the text is the main rule and you can express the allowed variation precisely.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Regular Expressions** | A partly valid ID passes | Use fullmatch for a whole-field rule |
| [Python Decorators and Properties](/notes/python-full-stack/python-decorators-and-properties/) | A decorated function loses its name | Apply wraps to the forwarding function |
| [Python venv and pip freeze](/notes/python-full-stack/python-venv-and-pip-freeze/) | A clean install lacks imports | Rebuild requirements using the intended project interpreter |

## Interview question

**When would search be appropriate?**

Extracting an ID embedded in a longer message requires finding a substring rather than validating the entire message.

## Practice exercise

Allow either DL or UP as a prefix with an alternation. Test lowercase, extra whitespace and a final newline.

### Check your solution

Both DL-0012 and UP-0099 pass. A lowercase prefix, an extra space and a newline fail under strict full-string validation unless the policy explicitly normalises them first.

## Key takeaways

- Use fullmatch for a whole-field rule.
- A regular expression describes a text pattern and a match object exposes the parts that satisfied it.

**Next:** [Python venv and pip freeze](/notes/python-full-stack/python-venv-and-pip-freeze/).
