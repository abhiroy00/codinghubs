---
title: Python Classes and Objects
description: Build a Python Batch class with instance attributes, methods and capacity checks. Trace self, protect a roster and test duplicate enrolment and cancellation.
---
## The idea in one sentence

**A class defines behaviour and each instance holds the state used by its methods.**

## A practical example

A training centre has two batches. Enrolling someone in the morning batch must leave the evening roster untouched.

**Study focus** — `Object-Oriented Programming (OOP): classes, objects, __init__`

Use Python 3.11 or later in a local practice environment.

```python
class Batch:
    def __init__(self, name):
        self.name = name
        self.members = set()
    def join(self, roll):
        self.members.add(roll)
am, pm = Batch("AM"), Batch("PM")
am.join(7)
print(len(am.members), len(pm.members))
```

## How it works

The lengths are one and zero. Initialisation allocates a fresh set on each object. Calling am.join supplies am as self.

### A closer look

An instance variable can refer to an object supplied by the caller. Assigning an external list directly to self.members means later edits by the caller can change the batch without using join. Copy the initial collection when the batch should own it. A shallow copy separates the outer collection but leaves nested mutable values shared. Decide who owns those records before exposing them.

## Begin with the rule the object must protect

A training centre has twelve chairs in a classroom. A confirmed registration occupies one chair. A second request from an already registered learner should leave the number of occupied chairs unchanged. A cancellation should release a chair only if that learner previously occupied one. These requirements describe a small system with state that changes over time.

The number of registered learners must always stay between zero and the available capacity. A condition that must remain true after every valid operation is often called an invariant. Identifying it before writing a class gives the design a concrete purpose. A class becomes useful when it keeps both the relevant data and the operations responsible for maintaining that condition together.

| Concept | Meaning in the example |
| --- | --- |
| Class | The definition of how a batch behaves |
| Instance | One particular morning or evening batch |
| Attribute | A stored value such as the batch name |
| Method | An operation such as joining or leaving |
| Invariant | The number of members never exceeds capacity |

## Trace the first two objects in memory

Calling a class ordinarily creates an instance and initialises it with the supplied arguments. The method __init__ receives the new instance through its first parameter. By convention that parameter is called self. The name is an ordinary parameter, but following the convention makes the program understandable to other Python developers.

```python
class Classroom:
    def __init__(self, name):
        self.name = name
        self.members = set()

    def add(self, roll):
        self.members.add(roll)

morning = Classroom("Morning")
evening = Classroom("Evening")
morning.add("S01")
print(morning.name, sorted(morning.members))
print(evening.name, sorted(evening.members))
print(morning.members is evening.members)
```

Morning has one member and Evening has none. The last comparison is False because the call to set runs inside the initializer every time a classroom is created. Each instance owns a different collection. A constructor parameter such as name is available during the call. Assigning it to self.name retains it after the initializer finishes.

Python obtains a bound method when you evaluate `morning.add`. That method already knows its receiving instance. For this ordinary method, `morning.add("S02")` and `Classroom.add(morning, "S02")` perform the same operation. Print the result of calling add and you will see None because the method changes the object without explicitly returning a value.

### An alias is another reference to the same classroom

```python
alias = morning
alias.add("S02")
print(alias is morning)
print(sorted(morning.members))
```

Both names lead to the same object. The original morning roster now contains S01 and S02. Creating another variable does not create a second classroom. To initialise a fresh group, call the class again. To copy an existing roster, decide explicitly whether the new group should share learner objects or retain only a snapshot of identifiers.

## Recognise accidental shared state

A class attribute is useful when a value genuinely belongs to the definition. A shared label describing the programme may be appropriate. A mutable set of enrolled learners almost always belongs to the instance. The next example intentionally demonstrates the mistake.

```python
class SharedRoom:
    members = set()

a = SharedRoom()
b = SharedRoom()
a.members.add("S09")
print("S09" in b.members)
print(a.members is b.members)
```

Both lines print True. Neither instance has its own members attribute, so attribute lookup finds the same set on the class. The method call mutates that set. Assigning a new set to a.members would create an instance attribute that shadows the class attribute for a, leaving b attached to the shared set. Move mutable roster initialisation into __init__ instead of relying on every caller to fix it.

## Design methods with observable outcomes

A registration request can succeed, repeat an existing membership or encounter a full room. If the method returns only a boolean, a caller may need another lookup to explain a rejection. For a small exercise, return a documented status string. A larger programme can use an enumeration or a result object to represent a fixed vocabulary.

```python
class TrainingBatch:
    def __init__(self, name, capacity):
        if type(capacity) is not int or capacity < 1:
            raise ValueError("Capacity must be a positive integer")
        self.name = name
        self._capacity = capacity
        self._members = set()

    def join(self, learner):
        if not isinstance(learner, str) or not learner.strip():
            raise ValueError("Learner ID required")
        learner = learner.strip()
        if learner in self._members:
            return "already enrolled"
        if len(self._members) >= self._capacity:
            return "full"
        self._members.add(learner)
        return "enrolled"

    def leave(self, learner):
        if learner not in self._members:
            return False
        self._members.remove(learner)
        return True

    def available(self):
        return self._capacity - len(self._members)

    def roster(self):
        return tuple(sorted(self._members))
```

The order inside join matters. Once the room fills up, a repeat request from a confirmed learner should still report already enrolled. Reversing the two checks would turn a successful retry into an apparent refusal. The capacity calculation uses the size of the set rather than maintaining another mutable count that could get out of sync.

The leading underscore signals an internal implementation detail. Python does not prevent a determined caller from accessing it. A roster method returning an immutable tuple gives ordinary consumers a safe and convenient view. For equal inputs the order is repeatable because the identifiers are sorted before conversion.

## Rehearse a registration day

Run this block after the class definition. Before reading the results, draw two columns labelled confirmed members and available seats. Update them after every method call.

```python
batch = TrainingBatch("Weekend", 2)
print(batch.join("S12"))
print(batch.join("S07"))
snapshot = batch.roster()
print(batch.join("S12"))
print(batch.join("S30"))
print(batch.leave("S07"))
print(batch.join("S30"))
print(snapshot, batch.roster(), batch.available())
```

| Operation | Result | Free seats |
| --- | --- | --- |
| Join S12 | enrolled | 1 |
| Join S07 | enrolled | 0 |
| Join S12 again | already enrolled | 0 |
| Join S30 | full | 0 |
| Leave S07 | True | 1 |
| Retry S30 | enrolled | 0 |

The earlier snapshot contains S07 and S12. The final roster contains S12 and S30. A report generated before the cancellation remains a faithful record of that earlier moment. By contrast, a reference to the underlying mutable set would change even after it had been handed to the reporting code.

## Verify invariants after a sequence of changes

A single example can confirm a normal registration. Sequences expose mistakes such as releasing capacity twice, forgetting to remove a learner or sharing state between separate instances. The next test uses public methods only, allowing the internal collection to change in a future implementation.

```python
first = TrainingBatch("A", 1)
second = TrainingBatch("B", 1)
assert first.join("S1") == "enrolled"
assert first.join("S1") == "already enrolled"
assert first.join("S2") == "full"
assert second.available() == 1
assert first.leave("S1") is True
assert first.leave("S1") is False
assert first.available() == 1
assert first.join("S2") == "enrolled"
assert len(first.roster()) + first.available() == 1
print("Batch invariants verified")
```

**Extension exercise.** Join currently strips surrounding whitespace but leave expects an already canonical identifier. Try joining a spaced identifier and cancelling it with the exact same raw string. Extract a shared normalisation method and call it at both boundaries. Decide whether upper- and lowercase identifiers are equivalent before changing that behaviour.

**Interview follow-up. Can this class prevent a production overbooking?** It illustrates a sequential business rule in one process. Two independent server processes can load the same remaining seat and reach different conclusions. A persistent booking system must also coordinate writes in the database and enforce uniqueness for the relevant batch and learner. Keep the object-level contract as a reference when writing integration tests for that durable implementation.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Classes and Objects** | Two batches share a roster | Allocate the set in the instance initializer |
| [Python Exceptions and Cleanup](/notes/python-full-stack/python-exceptions-and-cleanup/) | All failures have one label | Catch the narrow exception at the conversion boundary |
| [Inheritance and Polymorphism](/notes/python-full-stack/inheritance-and-polymorphism/) | One exporter returns the wrong type | Make the shared return contract explicit |

## Interview question

**What goes wrong with a mutable class attribute?**

Instances that have no separate attribute may all mutate the same collection.

## Practice exercise

Add a capacity argument. Admit a duplicate without consuming a seat and reject a new learner after capacity is reached.

### Check your solution

With one available seat the first learner succeeds. The same learner keeps the roster size at one. A second distinct learner cannot join until capacity is available.

## Key takeaways

- Allocate the set in the instance initializer.
- A class defines behaviour and each instance holds the state used by its methods.

**Next:** [Inheritance and Polymorphism](/notes/python-full-stack/inheritance-and-polymorphism/).
