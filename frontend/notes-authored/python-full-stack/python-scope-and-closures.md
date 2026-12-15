---
title: Python Scope and Closures
description: Trace Python local, enclosing, global and built-in scopes. Build independent counters, fix late binding and test nonlocal updates with closures.
---
## The idea in one sentence

**A closure retains access to bindings in an enclosing function after that function returns.**

## A practical example

Two classroom counters should advance independently even though both use identical code. Create a fresh enclosing scope whenever a new room opens.

**Study focus** — `Scope: local, global, nonlocal; closures`

Use Python 3.11 or later in a local practice environment.

```python
def counter():
    count = 0
    def tick():
        nonlocal count
        count += 1
        return count
    return tick
a, b = counter(), counter()
print(a(), a(), b())
```

## How it works

The sequence is one, two, one. Each invocation of counter creates a distinct binding. Both calls to a share one binding and b has its own.

### A closer look

A common closure surprise appears when creating callbacks inside a loop. Each callback can refer to the same changing loop variable and see its final value when called later. Capture the current value through a factory parameter or an explicit default argument on each callback. Compare this with the counter, where retaining a shared changing binding within one instance is exactly the desired behaviour.

## Start by asking where a name was defined

A course coordinator uses the word total in three places. The department records a total number of students, each teacher records a classroom total and a helper calculates the total for a single worksheet. Reusing the same spelling is safe when each value belongs to a clearly defined scope. The hard part is predicting which binding a particular line will access.

For ordinary nested functions a useful lookup model is LEGB. Look at the local function, enclosing function scopes, the module's global namespace and finally built-in names. Stop at the first applicable binding. The location where a function is defined determines its enclosing function scopes. A caller cannot replace them merely by using a variable with the same name.

```python
label = "department"

def make_reader():
    label = "classroom"
    def read():
        return label
    return read

def another_room(reader):
    label = "workshop"
    return reader()

reader = make_reader()
print(another_room(reader))
print(label)
```

The first result is classroom. The read function was defined inside make_reader and retains access to its binding of label. The workshop label belongs to another_room, which happens to call the reader. The second result is department because the final print is at module level.

| Name location | Typical lifetime | Example |
| --- | --- | --- |
| Local variable | One active function call unless retained | A temporary worksheet score |
| Enclosing binding | Can outlive an outer call through a closure | A classroom counter |
| Module global | Generally while the module remains loaded | A default course code |
| Built-in | Supplied through the built-in namespace | len or sum |

## Why reading before assignment can fail

A student writes a function that first prints a shared course name and later changes it. The student expects the initial print to use the module variable. Python first analyses the assignments within the function and normally treats the assigned name as local throughout that function.

```python
course = "Python"

def broken():
    print(course)
    course = "Django"

try:
    broken()
except UnboundLocalError:
    print("Local course has no value yet")
```

The assignment makes course local in broken. The first print tries to read that local name before it receives a value. Python raises UnboundLocalError even though a module variable with the same spelling exists. Moving the assignment into a rarely used conditional branch can cause the same problem because the name is still classified as local.

The clearest repair is often to pass a starting value into the function and return the replacement. This makes the dependency explicit at both ends of the call.

```python
def switch_course(previous, new):
    print("Leaving", previous)
    return new

course = "Python"
course = switch_course(course, "Django")
print("Now studying", course)
```

The output shows Leaving Python followed by Now studying Django. The caller decides whether to retain the replacement. This design also lets two callers share the function without sharing their current course.

## Distinguish rebinding from mutation

Assigning a name and modifying the object that name refers to are different actions. An inner function can append to a list from its enclosing scope without using nonlocal. It needs nonlocal when it wants to bind that same enclosing name to a different list.

```python
def make_log():
    events = []

    def append(event):
        events.append(event)

    def snapshot():
        return tuple(events)

    def reset():
        nonlocal events
        events = []

    return append, snapshot, reset

record, read, reset = make_log()
record("opened")
record("submitted")
before = read()
reset()
print(before)
print(read())
```

Append calls a method on the existing object. Snapshot returns a tuple so a caller cannot append new entries through the returned collection. Reset assigns a completely new list to the shared binding. The earlier tuple retains the two original strings. Calling read after reset produces the empty tuple.

If reset simply called `events.clear()`, every external reference to the same list would see its contents disappear. A fresh assignment affects the binding shared by the closures but leaves old references pointing to the earlier list. The distinction matters whenever a data structure escapes through a returned value or a callback.

## When global and nonlocal are appropriate

A global declaration targets the namespace of the module in which the function was defined. It does not create one universal value for every Python process or every module. If a web application runs several worker processes, each can have its own module-level counter. Restarting a worker also loses that in-memory value.

```python
requests_seen = 0

def count_request():
    global requests_seen
    requests_seen += 1
    return requests_seen

print(count_request(), count_request())
```

This single-process example gives one and two. A local diagnostic counter may be adequate for a classroom exercise. A durable total for a reporting dashboard needs a shared store with appropriate update semantics. Avoid using a global for learner-specific progress because separate requests can then interfere with each other.

Nonlocal asks Python to find a pre-existing binding in an enclosing function scope. It cannot invent an enclosing variable. If no matching binding exists, Python reports a syntax error while compiling the function. With several nested functions, the nearest applicable enclosing binding is chosen.

## Build two independent stateful tools

A closure can expose several operations over the same state without putting the state in a module global. In this example each classroom has a limited number of available seats. The reserve operation changes the remaining count only when there is capacity.

```python
def make_room(capacity):
    if type(capacity) is not int or capacity < 0:
        raise ValueError("Invalid capacity")
    remaining = capacity

    def reserve():
        nonlocal remaining
        if remaining == 0:
            return False
        remaining -= 1
        return True

    def available():
        return remaining

    return reserve, available

reserve_a, available_a = make_room(2)
reserve_b, available_b = make_room(1)
print(reserve_a(), reserve_a(), reserve_a())
print(available_a(), available_b())
print(reserve_b(), available_b())
```

The three attempts in room A produce True, True and False. At that point A has zero seats while B still has one. Reserving in B then succeeds and leaves zero. Every call to make_room constructs another enclosing binding. Operations returned by the same call share it. Operations returned by different calls do not.

This demonstration assumes one sequential process. It does not coordinate simultaneous requests from different application workers. A production booking system would need the persistent allocation rule discussed in [transactions and isolation](/notes/python-full-stack/transactions-and-isolation-levels/).

## Fix late binding in loop callbacks

A frequent interview problem asks why several callbacks all print the last lesson number. A closure generally reads the value of a captured binding when it runs. Creating a new function object during each iteration does not automatically create a new binding for the loop variable.

```python
def build_callbacks():
    callbacks = []
    for number in range(1, 4):
        callbacks.append(lambda: number)
    return callbacks

print([callback() for callback in build_callbacks()])
```

The result is three, three, three. Each callback refers to the same loop variable, whose final value is three. If the intention is to capture a number at creation time, store it as a default argument or pass it through a factory that establishes another local scope.

```python
def make_callback(number):
    return lambda: number

with_defaults = [lambda n=n: n for n in range(1, 4)]
with_factory = [make_callback(n) for n in range(1, 4)]
assert [fn() for fn in with_defaults] == [1, 2, 3]
assert [fn() for fn in with_factory] == [1, 2, 3]
print("Independent lesson callbacks verified")
```

The default version allows a caller to supply another value for n. The factory version returns a callback taking no arguments, which can be the clearer contract for a menu item. Neither approach automatically deep-copies a captured mutable object. A later mutation can still be visible through the stored reference.

## Interview follow-up and verification

**What happens if you name a local variable sum?** A later call to sum inside that scope attempts to use the local object. If it is an integer, calling it raises TypeError. Rename the variable to total or another precise name to restore access to the built-in.

**How would you test closure independence?** Alternate operations between two rooms with different capacities, exhaust one, then verify that the other can still reserve. Also keep a reference to the first available function while constructing additional rooms. That reference should continue to report the first room's state. Testing only one room cannot distinguish a closure from an accidental global.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Scope and Closures** | Callbacks all show the last label | Bind the current label when constructing each callback |
| [Lambda, Map, Filter and Reduce](/notes/python-full-stack/lambda-map-filter-and-reduce/) | A second pass is empty | Recreate the iterator or deliberately retain a small list |
| [Python Modules, Packages and pip](/notes/python-full-stack/python-modules-packages-and-pip/) | Importing a helper starts the program | Separate startup from module definitions |

## Interview question

**Why would removing nonlocal fail?**

Assignment makes count local to tick, so the increment reads it before assignment. Global would target module state.

## Practice exercise

Allow an initial count parameter. Start two counters at ten and demonstrate that advancing one leaves the other unchanged.

### Check your solution

For two counters starting at ten, two calls to the first and one to the second give eleven, twelve and eleven. The counters must retain different bindings.

## Key takeaways

- Bind the current label when constructing each callback.
- A closure retains access to bindings in an enclosing function after that function returns.

**Next:** [Python Modules, Packages and pip](/notes/python-full-stack/python-modules-packages-and-pip/).
