---
title: Inheritance and Polymorphism
description: Compare abstraction, inheritance, encapsulation and polymorphism in Python. Design interchangeable attendance exporters and test their shared behaviour.
---
## The idea in one sentence

**Polymorphism lets callers use a common operation while each implementation supplies its own behaviour.**

## A practical example

A training platform exports attendance for the accounts team as a number and for a coordinator as a sentence. The reporting loop should accept either formatter.

**Study focus** — `OOP Advanced: inheritance, polymorphism, encapsulation, abstraction`

Use Python 3.11 or later in a local practice environment.

```python
from abc import ABC, abstractmethod
class Export(ABC):
    @abstractmethod
    def render(self, count): ...
class Plain(Export):
    def render(self, count): return str(count)
class Summary(Export):
    def render(self, count): return f"{count} present"
for writer in [Plain(), Summary()]:
    print(writer.render(8))
```

## How it works

Plain returns 8 and Summary returns 8 present. The abstract method defines a requirement. Inheritance supplies the shared contract and encapsulation hides formatting decisions.

### A closer look

Inheritance is appropriate when every subtype can honour the parent's promise. A PDF exporter returning bytes cannot replace a text exporter if the caller immediately writes the result to a text stream. Split the contracts or make encoding explicit. Composition helps when independent concerns vary, such as combining one formatter with several destinations without creating a class for every pair.

## Four design questions behind object-oriented programming

A school wants to generate attendance reports for two audiences. A coordinator reads a short sentence. A partner application expects JSON. Both use the same underlying facts. If the reporting function checks the format name before every operation, adding another format will require editing many parts of the application.

Start by separating the common promise from the implementation details. The report should receive a batch identifier, a present count and a total number of enrolled learners. Every formatter should take those same facts and return a string. The caller can decide where that string goes.

| Idea | Design question | Attendance example |
| --- | --- | --- |
| Abstraction | What must the caller know? | Call render with one validated report |
| Encapsulation | Who protects the internal state? | The report validates its own counts |
| Inheritance | Which shared behaviour can a subtype reuse? | Exporters inherit a common interface |
| Polymorphism | Which implementation handles this call? | The selected formatter controls the output |

These concepts can appear together or separately. A class can protect its data without inheriting from a custom parent. Two independently written objects can support the same operation even if their classes have no application-specific ancestor in common.

## Represent the facts independently of their appearance

A report can be modelled as a small immutable record. A frozen data class generates an initializer and ordinary value comparisons. Its post-initialisation hook runs after the generated initializer assigns the fields. That is a convenient place for validation that depends on more than one value.

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Attendance:
    batch: str
    present: int
    total: int

    def __post_init__(self):
        if not self.batch.strip():
            raise ValueError("Batch required")
        if type(self.present) is not int or type(self.total) is not int:
            raise TypeError("Expected whole-number counts")
        if not 0 <= self.present <= self.total:
            raise ValueError("Impossible attendance")

    def fraction(self):
        return self.present / self.total if self.total else None

sample = Attendance("A", 9, 12)
print(sample.fraction())
print(Attendance("B", 0, 0).fraction())
```

The first fraction is 0.75. The second is None because a classroom without registered learners has no meaningful attendance rate. A nonempty class with nobody present should instead have a fraction of zero. Returning None for the first case lets a human-readable formatter display a dash and a machine-facing formatter emit JSON null.

This record stores only simple immutable values. A frozen data class containing a list would still need care because freezing a field assignment does not recursively freeze every referenced object. If reports contain a collection of entries, consider a tuple of immutable records for snapshots.

## Define a small abstract base class

An abstract base class can specify operations that a concrete implementation must supply. Python's abc module provides ABC and abstractmethod. Create a narrow rendering contract and keep file access and database queries outside it.

```python
from abc import ABC, abstractmethod
import json

class AttendanceWriter(ABC):
    @abstractmethod
    def render(self, report: Attendance) -> str:
        raise NotImplementedError

class SentenceWriter(AttendanceWriter):
    def render(self, report):
        fraction = report.fraction()
        label = "pending" if fraction is None else f"{fraction:.0%}"
        return f"{report.batch}: {report.present}/{report.total} ({label})"

class JsonWriter(AttendanceWriter):
    def render(self, report):
        return json.dumps({
            "batch": report.batch,
            "present": report.present,
            "total": report.total,
            "fraction": report.fraction(),
        }, sort_keys=True)

for writer in (SentenceWriter(), JsonWriter()):
    print(writer.render(sample))
```

The first output is A followed by 9/12 and 75 percent. The JSON representation retains numeric values and a fraction suitable for a downstream calculation. Rounding to a whole percentage is a presentation decision that belongs to the sentence formatter. It does not alter the underlying report.

Trying to instantiate AttendanceWriter directly raises TypeError because render is abstract. A subclass that omits the method also remains abstract. Implementing a method with the correct name makes a class concrete, but that check alone cannot establish that the method honours the promised behaviour. A mistaken implementation could return bytes or discard the supplied report.

## Trace method selection and reuse with super

A specialised sentence writer needs to prefix every ordinary sentence with an institution label. It can reuse the existing formatter and change only the part that differs.

```python
class LabelledWriter(SentenceWriter):
    def __init__(self, label):
        self.label = label

    def render(self, report):
        base = super().render(report)
        return f"[{self.label}] {base}"

writer = LabelledWriter("Weekend")
print(writer.render(sample))
print([c.__name__ for c in LabelledWriter.__mro__])
```

The output includes the Weekend prefix followed by the sentence produced by SentenceWriter. The method resolution order begins with LabelledWriter, then SentenceWriter and AttendanceWriter. Super continues lookup through that order. In a simple single-inheritance example the next implementation usually belongs to the direct parent.

If a subclass defines its own initializer and the base class also requires initialisation, call the appropriate superclass initializer deliberately. Python does not automatically call a hidden parent initializer after running the new one. Here the parent has no extra constructor state to prepare.

## Replace a growing hierarchy with composition

Imagine the same prefix can be added to three text formats, alongside optional indentation and destination-specific wrapping. A separate subclass for every combination quickly becomes difficult to maintain. A wrapper object can accept an existing writer and apply a reusable transformation.

```python
class Indented:
    def __init__(self, inner):
        self.inner = inner

    def render(self, report):
        text = self.inner.render(report)
        return "\n".join("  " + line for line in text.splitlines())

print(repr(Indented(SentenceWriter()).render(sample)))
```

Indented has no explicit relationship to AttendanceWriter, yet it provides a compatible render method for the reporting loop. This is a form of duck typing. The wrapper holds another object and delegates part of the work to it. Inheritance described a specialised writer. Composition describes a writer assembled from another component.

A wrapper still needs to respect the output contract. Adding a prose prefix to a JSON document can make it impossible to decode. If another consumer expects valid JSON, extend the structured data before serialisation or use a JSON-aware transformation. A method returning str is only the first part of the contract.

## Design an extension and test every implementation

A plain-text tally is useful for a narrow terminal display. It returns only the current headcount. Adding it should leave the existing reporting loop unchanged. The following test iterates through several representative reports for each writer, then checks format-specific promises separately.

```python
class TallyWriter(AttendanceWriter):
    def render(self, report):
        return str(report.present)

writers = [SentenceWriter(), JsonWriter(), TallyWriter()]
reports = [Attendance("A", 9, 12), Attendance("B", 0, 4),
           Attendance("C", 0, 0)]
for writer in writers:
    for record in reports:
        text = writer.render(record)
        assert isinstance(text, str)
        assert text == writer.render(record)

assert TallyWriter().render(reports[0]) == "9"
assert "0%" in SentenceWriter().render(reports[1])
assert "pending" in SentenceWriter().render(reports[2])
assert json.loads(JsonWriter().render(reports[2]))["fraction"] is None
print("Three formats checked against three reports")
```

A single superficial test that every call returns text could pass even if every writer returned an empty string. The final checks establish meanings specific to each representation. A JSON test parses the document and inspects its field instead of comparing spacing or key order. This leaves room for harmless formatting changes.

**Interview follow-up. Should a writer fetch its own attendance rows?** Keeping retrieval outside the renderer allows several representations to use an identical snapshot. It also avoids a second database read changing the numbers halfway through generating a report. A service layer can verify permissions, obtain the report and pass it to a selected formatter. A file adapter can then persist the output or return it to an HTTP client.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Inheritance and Polymorphism** | One exporter returns the wrong type | Make the shared return contract explicit |
| [Python Classes and Objects](/notes/python-full-stack/python-classes-and-objects/) | Two batches share a roster | Allocate the set in the instance initializer |
| [Python Dunder Methods](/notes/python-full-stack/python-dunder-methods/) | Equal objects behave as different keys | Check equality and stable hashing together |

## Interview question

**Must polymorphism use inheritance?**

Python callers can also use any object with a compatible render method through duck typing.

## Practice exercise

Add a JSON formatter without editing the loop body. Decide whether the formatters should also own database access.

### Check your solution

The new formatter should satisfy the same return contract as the other exporters. Database access belongs outside a formatter that only needs an already calculated count.

## Key takeaways

- Make the shared return contract explicit.
- Polymorphism lets callers use a common operation while each implementation supplies its own behaviour.

**Next:** [Python Dunder Methods](/notes/python-full-stack/python-dunder-methods/).
