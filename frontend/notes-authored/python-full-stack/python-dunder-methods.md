---
title: Python Dunder Methods
description: Implement Python __str__, __repr__, __len__ and __eq__ for a timetable. Test readable output, equality, hashing, iteration and empty schedules.
---
## The idea in one sentence

**Special methods connect custom objects to ordinary operations such as printing, equality and length.**

## A practical example

A timetable needs a compact student-facing label and a precise debugging representation. Both should come from the same underlying slots.

**Study focus** — `Magic / dunder methods: __str__, __repr__, __len__, __eq__`

Use Python 3.11 or later in a local practice environment.

```python
class Plan:
    def __init__(self, slots): self.slots = tuple(slots)
    def __len__(self): return len(self.slots)
    def __str__(self): return f"{len(self)} classes"
    def __repr__(self): return f"Plan({self.slots!r})"
    def __eq__(self, other):
        if not isinstance(other, Plan): return NotImplemented
        return self.slots == other.slots
p = Plan(["Mon", "Wed"])
print(p, repr(p), p == Plan(p.slots))
```

## How it works

The friendly label shows two classes. The representation exposes the actual tuple. A second object with the same ordered slots compares equal.

### A closer look

Equality also affects hashing. Defining custom equality on a mutable class normally makes instances unhashable unless hashing is deliberately supplied. A value used as a dictionary key needs a stable hash consistent with equality. Avoid deriving a hash from a list that can change after insertion. For an immutable timetable, a frozen data class containing a tuple can express these rules more directly.

## Why special methods exist

Suppose the timetable page displays three classes, an administrator compares two drafts and a test failure prints the entire schedule. The underlying information is the same, but each consumer needs a different interface. Python's data model lets a custom object participate in built-in operations so callers can ask familiar questions such as its length or whether two values compare equal.

Names with paired leading and trailing underscores are commonly called dunder names. Special methods have defined meanings. A programmer normally calls the public operation, such as len or repr, while the class supplies the corresponding method. Avoid inventing unrelated double-underscore names for ordinary application functions because the naming convention is reserved for language-defined behaviour.

| Expression | Method involved | Required result in this example |
| --- | --- | --- |
| `str(plan)` | __str__ | Friendly timetable label |
| `repr(plan)` | __repr__ | Diagnostic text with slot details |
| `len(plan)` | __len__ | Nonnegative integer count |
| `left == right` | __eq__ | A comparison or a signal to try another implementation |
| `iter(plan)` | __iter__ | An iterator over the slots |

Special operations can have fallback rules. A class without a custom string method can still display a representation. A class without an explicit boolean method may derive truthiness from its length. Understanding those fallbacks prevents surprises when a small change affects more than one expression.

## Start with an explicit definition of equality

Two schedules contain Monday and Wednesday. Should swapping their order make a different schedule? For a chronological plan, sequence is meaningful. For a membership list of available weekdays, order may be irrelevant. Choose the domain rule before implementing the comparison. This lesson treats both term and slot order as meaningful.

```python
class Timetable:
    def __init__(self, term, slots):
        self.term = term
        self.slots = tuple(slots)

    def __len__(self):
        return len(self.slots)

    def __iter__(self):
        return iter(self.slots)

    def __str__(self):
        noun = "class" if len(self) == 1 else "classes"
        return f"{self.term}: {len(self)} {noun}"

    def __repr__(self):
        return f"Timetable({self.term!r}, {self.slots!r})"

    def __eq__(self, other):
        if type(other) is not type(self):
            return NotImplemented
        return (self.term, self.slots) == (other.term, other.slots)

plan = Timetable("July", ["Mon", "Wed"])
print(plan)
print(repr(plan))
print(len(plan), list(plan))
```

The first line prints July followed by two classes. The representation includes quotes around the term and a tuple containing Mon and Wed. Calling list on the timetable consumes the iterator and produces a new list of its slots. The original input was converted to a tuple, protecting the observed sequence from later additions to the original list.

The exact-type check deliberately avoids comparing a specialised schedule that could attach meaning to additional fields. Another class might use isinstance to allow compatible subclasses. Whichever policy you choose, test comparisons in both directions and make sure equal objects represent the same domain value.

## Friendly output and debugging output

A learner needs a short label that reads naturally. During development it helps to see whether a slot contains a trailing space or an unexpected newline. The conversion flag !r inside an f-string uses the diagnostic representation of that field. This often makes invisible whitespace visible.

```python
odd = Timetable("July", ["Mon ", "Wed"])
print(str(odd))
print(repr(odd))
print([plan, odd])
print(plan == odd)
```

Both friendly labels announce two classes. Only the representation reveals that the first slot differs. A list typically uses the representation of its elements when building its own display, which explains why printing a list of timetables looks different from printing one timetable directly.

A good representation is concise and useful when investigating a problem. Exclude private learner records, credentials and large payloads when those values should never reach a log. Even when a representation resembles a constructor call, treat it as diagnostic text. Use an explicit serialisation format for persistent storage.

## Length, truthiness and valid empty values

If an object has no __bool__ method, Python can use __len__ to determine its truth value. An empty timetable therefore behaves as false in a condition. An object with one session behaves as true.

```python
empty = Timetable("August", [])
single = Timetable("August", ["Fri"])
print(bool(empty), bool(single))
print(str(single))
print(empty is None)
```

The empty object is still an actual timetable. The final check prints False. If your API accepts either a missing timetable or a timetable with zero classes, an ordinary `if plan` test cannot distinguish those cases. Use `plan is None` for a missing object and `len(plan) == 0` for a confirmed empty schedule.

The length method must return a nonnegative integer that Python can use as a length. Returning a descriptive string such as two classes breaks the built-in contract. Keep formatting inside the string method and return actual counts from length. If computing the count requires network access, consider making that cost visible through an explicit method instead.

## Understand NotImplemented during comparison

The special value NotImplemented tells Python that the current comparison implementation does not know how to compare the supplied pair of types. It gives the other operand an opportunity to participate under Python's comparison rules. It is different from raising NotImplementedError, which interrupts the normal operation with an exception.

```python
other = Timetable("July", ["Mon", "Wed"])
reversed_plan = Timetable("July", ["Wed", "Mon"])
print(plan == other)
print(plan is other)
print(plan == reversed_plan)
print(plan == ("Mon", "Wed"))
print(plan.__eq__(42) is NotImplemented)
```

The first result is True because both value fields agree. The identity result is False because two separate instances were created. Reversing the slots changes equality. The tuple lacks a term and belongs to an unrelated type. The final direct method call is included to expose the comparison protocol during this exercise. Ordinary application code should use the equality operator.

## Explain the connection between equality and hashing

A dictionary uses a key's hash to narrow the lookup and equality to distinguish matching candidates. Equal keys must have equal hashes. If the properties used for hashing could change after insertion, the object could become impossible to find through the expected lookup.

The Timetable class defines equality and leaves hashing disabled. Although its slots attribute initially contains a tuple, the instance can still receive a different term or a new tuple. For an immutable lookup key, consider a separate frozen value that contains only stable hashable fields.

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class ScheduleKey:
    term: str
    slots: tuple[str, ...]

first = ScheduleKey("July", ("Mon", "Wed"))
second = ScheduleKey("July", ("Mon", "Wed"))
lookup = {first: "published"}
print(lookup[second])
assert first == second
assert hash(first) == hash(second)
```

The dictionary retrieves published through the independently constructed second key. Do not assume that two unequal objects always produce different hashes. Collisions are possible. Also avoid persisting the built-in hash of a string-based key as a permanent identifier because hash values can differ between interpreter processes.

## Test the complete public contract

```python
source = ["Tue"]
copied = Timetable("June", source)
source.append("Thu")
assert len(copied) == 1
assert list(copied) == ["Tue"]
assert list(copied) == list(copied)
assert str(copied) == "June: 1 class"
assert copied == Timetable("June", ["Tue"])
assert copied != Timetable("July", ["Tue"])
assert not Timetable("June", [])
print("Timetable checks passed")
```

The repeated list conversion confirms that every call to iter obtains a fresh iterator. Returning one already exhausted iterator from the timetable would cause the second traversal to lose its contents. This distinction becomes important when one part of a page counts sessions and another independently renders them.

**Interview follow-up. Which special methods should a domain class implement?** Choose the operations with a clear business meaning and an unsurprising result. A meaningful length and a diagnostic representation can be useful without adding arbitrary arithmetic or ordering. If no one can explain what one timetable being greater than another means, expose an explicit sorting key such as the first scheduled date instead.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Dunder Methods** | Equal objects behave as different keys | Check equality and stable hashing together |
| [Inheritance and Polymorphism](/notes/python-full-stack/inheritance-and-polymorphism/) | One exporter returns the wrong type | Make the shared return contract explicit |
| [Generators and Context Managers](/notes/python-full-stack/generators-and-context-managers/) | A lazy reader reaches a closed stream | Consume results within the lifetime of the stream |

## Interview question

**Why return NotImplemented?**

It allows Python to try the other operand's comparison logic for an unfamiliar type.

## Practice exercise

Test an empty plan, equal plans and reversed slots. Decide whether order should affect equality in your application.

### Check your solution

An empty plan has length zero. Two equal ordered tuples compare equal and reversing the order changes equality when there are at least two distinct slots.

## Key takeaways

- Check equality and stable hashing together.
- Special methods connect custom objects to ordinary operations such as printing, equality and length.

**Next:** [Generators and Context Managers](/notes/python-full-stack/generators-and-context-managers/).
