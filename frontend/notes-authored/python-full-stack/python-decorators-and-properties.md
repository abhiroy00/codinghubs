---
title: Python Decorators and Properties
description: Build Python function and class decorators, preserve metadata with functools.wraps, trace decorator order and implement validated properties for a report.
---
## The idea in one sentence

**A decorator receives a definition and returns the object that its name will refer to.**

## A practical example

An internal reporting tool needs to record calls without changing the calculation. Wrap the function and forward both positional and named arguments.

**Study focus** — `Decorators: function decorators, class decorators, @property`

Use Python 3.11 or later in a local practice environment.

```python
from functools import wraps
def trace(fn):
    @wraps(fn)
    def run(*args, **kwargs):
        print(fn.__name__)
        return fn(*args, **kwargs)
    return run
@trace
def double(n): return n * 2
print(double(n=6))
```

## How it works

Decoration effectively assigns double = trace(double). Calling it prints double followed by 12. Wraps preserves metadata used by help and inspection tools.

### A closer look

Stacked decorators apply from the function outward. With a timing decorator outside a cache, even a cache hit gets timed. Reverse them and the timer runs only when the cache computes a value. Draw the nested calls before debugging surprising logs. A property can also hide work behind attribute syntax, so reserve it for inexpensive observations whose cost will not surprise a caller.

## What the decorator syntax actually does

A teacher wants to record how often students request a report. The calculations already work. Changing every calculation to add a counter would mix a reporting concern into several unrelated functions. A decorator provides a way to apply the same surrounding behaviour to each chosen function.

Start without the special syntax. Receive a function, construct another function that calls it and return the new function. The original is retained through the enclosing scope.

```python
from functools import wraps

def counted(function):
    calls = 0

    @wraps(function)
    def wrapper(*args, **kwargs):
        nonlocal calls
        calls += 1
        print("Attempt", calls)
        return function(*args, **kwargs)

    return wrapper

def percentage(part, total):
    return 100 * part / total

tracked = counted(percentage)
print(tracked(3, 4))
print(tracked(part=9, total=10))
```

The output shows attempt one with 75.0 and attempt two with 90.0. The original percentage function still exists under its original name in this example. The variable tracked refers to the wrapper returned by counted. Writing `@counted` above a definition performs a similar transformation and assigns the result back to the function's name.

Notice when each operation happens. The outer function runs at decoration time. It creates the counter and returns a wrapper. The wrapper runs later, whenever a caller invokes the decorated function. Statements put in the wrong layer can execute during an import instead of during a request.

## Preserve the original interface

A decorator forwarding arbitrary calls needs to handle both positional and keyword arguments. It must also return the result of the original call unless changing the return contract is an explicit purpose. Omitting return can produce a puzzling failure where the original work happens but the caller receives None.

```python
from functools import wraps
from inspect import signature

def announce(fn):
    @wraps(fn)
    def invoke(*args, **kwargs):
        print("Running", fn.__name__)
        return fn(*args, **kwargs)
    return invoke

@announce
def total(values, *, discount=0):
    """Return the sum after a fixed discount."""
    return sum(values) - discount

print(total([100, 50], discount=20))
print(total.__name__)
print(total.__doc__)
print(signature(total))
```

The calculation returns 130. The visible name remains total and the documentation describes the calculation. Wraps also maintains a reference to the wrapped function. Inspection tools can follow that reference to show the original signature. This matters when web frameworks or documentation generators use callable metadata.

The wrapper in this example is synchronous. If the original function is asynchronous, calling it produces a coroutine. A wrapper intending to time the actual asynchronous work must await that coroutine in an async function. Measuring the creation of the coroutine alone will miss the work it eventually performs.

## Build a decorator that accepts options

Sometimes the surrounding rule needs configuration. For example, a practice report should refuse a request for more rows than a page can display. A decorator factory first captures a maximum and returns the decorator that receives the target function.

```python
from functools import wraps

def limit_rows(maximum):
    if type(maximum) is not int or maximum < 1:
        raise ValueError("Positive maximum required")

    def decorate(fn):
        @wraps(fn)
        def checked(count):
            if type(count) is not int or not 0 <= count <= maximum:
                raise ValueError("Outside permitted row count")
            return fn(count)
        return checked

    return decorate

@limit_rows(3)
def preview(count):
    return list(range(1, count + 1))

print(preview(0))
print(preview(3))
try:
    preview(4)
except ValueError as error:
    print(error)
```

The first two calls produce an empty list and the list one through three. The final call is rejected before the original preview function runs. The three layers have different inputs. The factory receives configuration, the decorator receives a function and the wrapper receives runtime arguments.

This wrapper deliberately supports functions with one argument called count. Applying it to a method that also receives self would require a different call contract. A reusable decorator should either document that restriction or handle the additional parameter explicitly.

## Trace stacked decorators

When several decorators appear above a definition, the decorator closest to the function is applied first. The outer wrapper receives the result. Ordinary invocation then enters the outer wrapper first. The next example records both directions using a small list.

```python
from functools import wraps

history = []

def stage(label):
    def decorate(fn):
        history.append("build " + label)
        @wraps(fn)
        def run():
            history.append("enter " + label)
            try:
                return fn()
            finally:
                history.append("exit " + label)
        return run
    return decorate

@stage("outer")
@stage("inner")
def render_report():
    history.append("render")
    return "done"

assert render_report() == "done"
print(history)
```

| Phase | Recorded order |
| --- | --- |
| Decoration | build inner, build outer |
| Start of the call | enter outer, enter inner |
| Calculation | render |
| Cleanup | exit inner, exit outer |

The finally clause preserves the exit record even if rendering fails. A practical application is measurement around a cached function. A timer outside a cache measures every attempted call, including hits. A timer inside a cache observes only the calculations the cache actually executes. Either ordering can be correct depending on the question your metric should answer.

## Use a property for a derived value

A report already stores its rows. Keeping a second numeric field for the count creates a risk that one update changes the rows but forgets the count. A read-only property can calculate the value each time the caller reads it.

```python
class Report:
    def __init__(self, rows):
        self._rows = list(rows)

    @property
    def row_count(self):
        return len(self._rows)

    def add(self, row):
        self._rows.append(row)

report = Report(["A", "B"])
print(report.row_count)
report.add("C")
print(report.row_count)
```

Accessing row_count uses ordinary attribute syntax and produces two, then three. There is no setter, so trying to assign directly to row_count raises AttributeError. The underlying collection remains mutable through the add method. A property is particularly suitable when the observation is inexpensive and predictable. Database exports, network calls and expensive recalculations are usually clearer as explicitly named operations.

A property setter can also validate changes to a writable attribute. Use a separate internal name for storage. Assigning back to the same public property inside the setter would call the setter recursively.

```python
class Page:
    def __init__(self, size):
        self.size = size

    @property
    def size(self):
        return self._size

    @size.setter
    def size(self, value):
        if type(value) is not int or not 1 <= value <= 100:
            raise ValueError("Page size must be 1 through 100")
        self._size = value

page = Page(20)
try:
    page.size = 0
except ValueError:
    pass
assert page.size == 20
```

The validation occurs before updating the stored value. A rejected assignment therefore preserves the previous valid size. Initialisation also uses the setter, so the same rule applies when creating a page and changing it later.

## Register a report class at definition time

A class decorator receives the class object after the class body has been evaluated. The following registry preserves the original class and rejects duplicate registrations. Returning the original object is important because the decorated name is bound to whatever the decorator returns.

```python
registry = {}

def register(cls):
    if cls.__name__ in registry:
        raise ValueError("Duplicate report class")
    registry[cls.__name__] = cls
    return cls

@register
class WeeklyReport(Report):
    pass

created = registry["WeeklyReport"](["Monday", "Friday"])
assert isinstance(created, WeeklyReport)
assert created.row_count == 2
print("Weekly report registered")
```

**Interview follow-up. When does registration happen?** The class must actually be defined, which normally happens when its module is imported. A registry can be empty if the module containing the decorated class was never loaded. Make application startup explicit and test the set of registered names. Never treat a class name supplied by a client as permission to execute an unrestricted operation.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Decorators and Properties** | A decorated function loses its name | Apply wraps to the forwarding function |
| [Generators and Context Managers](/notes/python-full-stack/generators-and-context-managers/) | A lazy reader reaches a closed stream | Consume results within the lifetime of the stream |
| [Python Regular Expressions](/notes/python-full-stack/python-regular-expressions/) | A partly valid ID passes | Use fullmatch for a whole-field rule |

## Interview question

**How does a property differ?**

A property turns a getter into an attribute descriptor. A class decorator instead receives a completed class and can register it.

## Practice exercise

Create a class decorator that stores each report class by name. Add a read-only property that derives its current row count.

### Check your solution

The registry should contain one entry for each class name. Reading the computed property should require no method parentheses and should reflect changes in the underlying rows.

## Key takeaways

- Apply wraps to the forwarding function.
- A decorator receives a definition and returns the object that its name will refer to.

**Next:** [Python Regular Expressions](/notes/python-full-stack/python-regular-expressions/).
