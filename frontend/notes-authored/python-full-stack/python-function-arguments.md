---
title: Python Function Arguments
description: Master Python functions with positional-only and keyword-only parameters, defaults, *args and **kwargs. Build an invoice calculator and test invalid calls.
---
## The idea in one sentence

**A function signature specifies which inputs callers can supply by position, by name or through a variable collection.**

## A practical example

A fee report accepts several item amounts and optional labels. Making the discount keyword-only prevents an extra charge from becoming a discount by accident.

**Study focus** — `Functions: def, arguments, *args, **kwargs, default values`

Use Python 3.11 or later in a local practice environment.

```python
def invoice(*amounts, discount=0, **labels):
    total = sum(amounts) - discount
    return labels.get("batch", "general"), total
print(invoice(500, 250, discount=50, batch="A"))
```

## How it works

The positional tuple contains 500 and 250. The named discount binds separately. Remaining keywords form a dictionary. The result pairs A with 700.

### A closer look

A positional-only parameter before a slash prevents callers from depending on its internal name. A bare star introduces keyword-only arguments without collecting extra positions. For a function accepting an amount and a tax rate, spelling out tax_rate at the call site makes accidental reversal less likely. Validate arbitrary keyword options when a misspelling could silently change a financial calculation.

## What happens between the call and the result?

A function definition is a reusable agreement. The designer chooses the inputs, the work performed and the form of the result. The caller supplies arguments and decides what to do with the returned value. Two callers can use the same fee calculation in very different ways. A terminal report might print it while a web view serialises it into JSON.

A **parameter** is a name in the definition. An **argument** is a value or expression supplied during a call. In the example below, unit_price and quantity are parameters. The number 125 and the expression learners plus one are arguments.

```python
def subtotal(unit_price, quantity):
    amount = unit_price * quantity
    return amount

learners = 3
due = subtotal(125, learners + 1)
print(due)
```

The caller evaluates the quantity expression to four. Python binds 125 to unit_price and four to quantity, then enters the body. The local name amount holds 500. Return hands that number back to the caller and the outer assignment stores it in due. The variable learners still holds three.

A function that prints the amount and reaches the end of its body without returning a value produces None. That difference becomes visible when the caller tries to subtract a discount. A useful calculation function returns the number. The presentation code decides how to show the number to a learner.

## Positional and keyword arguments

An ordinary parameter accepts its value by position or by name. Naming an argument is particularly helpful when several neighbouring inputs have the same type. Consider a workshop with a seat price, a headcount and a fixed deduction.

```python
def workshop(price, count, discount=0):
    return price * count - discount

print(workshop(250, 4))
print(workshop(250, 4, 100))
print(workshop(count=4, discount=100, price=250))
print(workshop(250, count=4, discount=100))
```

The first call gives 1000 because the default discount is zero. The remaining three give 900. The order of named arguments can differ from the declaration because their names determine the binding. For ordinary calls, positional arguments come before keyword arguments.

| Call | Outcome | Explanation |
| --- | --- | --- |
| `workshop(250)` | TypeError | The required count is missing |
| `workshop(250, 4, count=3)` | TypeError | Count received two values |
| `workshop(250, 4, coupon=10)` | TypeError | The signature has no coupon parameter |
| `workshop(250, 4, 100, 2)` | TypeError | Four positional values exceed the available slots |

These errors occur while Python is binding arguments. A check inside the function cannot fix a call that never enters its body. When reading a traceback, compare the exact call with the current function definition before looking at the arithmetic.

## Use a slash and a star to express intent

A slash in a signature marks earlier parameters as positional-only. A bare star requires later parameters to be supplied by keyword. Parameters between those two markers support both forms. Keeping a small number of meaningful names visible at the call site can prevent expensive misunderstandings.

```python
def quote(amount, /, quantity=1, *, discount=0):
    return amount * quantity - discount

print(quote(800))
print(quote(800, 2, discount=100))
print(quote(800, quantity=2, discount=100))
```

The results are 800, 1500 and 1500. Calling `quote(amount=800)` fails because the slash forbids passing amount by name. Calling `quote(800, 2, 100)` also fails because discount must be named.

A positional-only parameter can be useful when the internal parameter name is an implementation detail that callers should not depend on. Keyword-only parameters are especially helpful for flags and optional settings. Compare a call ending in `True, False` with one ending in `include_tax=True, email_copy=False`. The named form communicates two independent choices without requiring the reader to open the definition.

## Default values and shared state

Python evaluates default expressions when execution reaches the function definition. Every call that omits the parameter can receive that same object. A mutable default therefore creates a subtle problem when each request should start with a fresh collection.

```python
def unsafe_append(code, entries=[]):
    entries.append(code)
    return entries

print(unsafe_append("PY"))
print(unsafe_append("SQL"))
```

The first result contains PY. The second contains both PY and SQL even though the caller did not supply a previous list. In a web application this could mix information from unrelated requests handled by the same Python process.

```python
def append_code(code, entries=None):
    if entries is None:
        entries = []
    entries.append(code)
    return entries

print(append_code("PY"))
print(append_code("SQL"))
existing = []
append_code("WEB", existing)
print(existing)
```

Each omitted list now starts empty. An explicitly supplied empty list remains the caller's object, so existing ends up containing WEB. Replacing the identity check with `entries = entries or []` would create a different list whenever the caller intentionally supplied an empty one. The correct choice depends on whether the function promises to mutate the caller's collection.

If None itself has business meaning, use a private sentinel such as `MISSING = object()` as the default. Test identity against that sentinel to distinguish an omitted field from an explicitly submitted None. This distinction is useful when editing a record where omission leaves the previous value unchanged and an explicit empty choice clears it.

## Collecting arguments and unpacking a call

A parameter prefixed with one star collects excess positional arguments into a tuple. Two stars collect unmatched keyword arguments into a dictionary. The names args and kwargs are conventions. Descriptive alternatives like amounts and labels often make a domain-specific function easier to read.

```python
def inspect_order(reference, *items, priority=False, **metadata):
    print("reference", reference)
    print("items", items)
    print("priority", priority)
    print("metadata", metadata)

products = ["workbook", "lab access"]
details = {"batch": "A", "channel": "online"}
inspect_order("R7", *products, priority=True, **details)
```

```text
reference R7
items ('workbook', 'lab access')
priority True
metadata {'batch': 'A', 'channel': 'online'}
```

At the call site the stars unpack existing collections. Inside the signature the stars collect values. Priority has its own named parameter, so it does not appear in metadata. A mapping expanded into keyword arguments must have string keys. If details already contained priority, passing another explicit priority would create a duplicate binding and raise TypeError.

Prefer a fixed signature when the allowed options are known. A function that accepts every keyword may silently accept an accidental spelling such as disocunt. If an extension point is genuinely required, validate the names and reject unsupported values before performing work.

## Lab exercise with an invoice contract

Design a calculation for a local practice store. All amounts are whole paise. A customer can select zero or more nonnegative charge lines and one fixed discount. An empty invoice is valid only with a zero discount. The invoice should expose the subtotal, deduction and amount due independently so a reviewer can reconcile the final figure.

```python
def invoice_paise(*charges, discount=0, batch="general"):
    if not isinstance(batch, str) or not batch.strip():
        raise ValueError("Batch name required")
    for value in (*charges, discount):
        if type(value) is not int:
            raise TypeError("Amounts must be integer paise")
        if value < 0:
            raise ValueError("Amounts cannot be negative")
    subtotal = sum(charges)
    if discount > subtotal:
        raise ValueError("Discount exceeds subtotal")
    return {
        "batch": batch.strip(),
        "subtotal": subtotal,
        "discount": discount,
        "due": subtotal - discount,
    }

fees = [50_000, 25_000]
options = {"discount": 5_000, "batch": " A "}
result = invoice_paise(*fees, **options)
print(result)
```

The subtotal is 75000 paise. A discount of 5000 leaves 70000 paise, equivalent to ₹700. The name is trimmed to A. Rejecting a boolean prevents a JSON true from becoming an accidental one-paisa charge. The explicit signature also rejects misspelled options before any invoice is produced.

### Test both valid and rejected calls

Run these checks after defining invoice_paise. The tests cover ordinary arithmetic, a zero balance, an empty selection, a negative amount and an unexpected keyword. Each rejected case names the exception it expects so an unrelated programming error cannot quietly satisfy the test.

```python
assert invoice_paise()["due"] == 0
assert invoice_paise(500, discount=500)["due"] == 0
assert invoice_paise(500, 250, discount=50)["due"] == 700

invalid_calls = [
    ((-1,), {}, ValueError),
    ((50,), {"discount": 51}, ValueError),
    ((True,), {}, TypeError),
    ((100,), {"disocunt": 5}, TypeError),
]
for amounts, options, expected in invalid_calls:
    try:
        invoice_paise(*amounts, **options)
    except expected:
        continue
    raise AssertionError((amounts, options))
print("Invoice cases passed")
```

**Interview follow-up. Why separate a calculation from sending a receipt?** A calculation with explicit inputs can be called repeatedly while testing without contacting an external service. Sending a receipt has an observable side effect. Keeping delivery separate lets a caller validate and save an invoice first, then choose whether a delivery attempt is needed. If delivery fails, the program can retry that step without recalculating a different amount from a changed catalogue.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Function Arguments** | One call remembers another call's rows | Allocate a fresh collection inside each call |
| [Python for and while Loops](/notes/python-full-stack/python-for-and-while-loops/) | An empty scan enters the list | Use continue instead of an empty pass branch |
| [Lambda, Map, Filter and Reduce](/notes/python-full-stack/lambda-map-filter-and-reduce/) | A second pass is empty | Recreate the iterator or deliberately retain a small list |

## Interview question

**Why avoid a list default?**

Default expressions run at definition time. Mutating that list makes later calls inherit earlier entries.

## Practice exercise

Reject a discount greater than the subtotal. Test no charges, an exact discount and an unexpected label.

### Check your solution

An empty invoice totals zero. A discount equal to the subtotal leaves zero due. A larger discount raises a deliberate validation error before returning an invoice.

## Key takeaways

- Allocate a fresh collection inside each call.
- A function signature specifies which inputs callers can supply by position, by name or through a variable collection.

**Next:** [Lambda, Map, Filter and Reduce](/notes/python-full-stack/lambda-map-filter-and-reduce/).
