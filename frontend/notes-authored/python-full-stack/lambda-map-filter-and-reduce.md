---
title: Lambda, Map, Filter and Reduce
description: Understand Python lambda functions, map, filter and reduce with a bookstore inventory report. Trace lazy evaluation, sort keys and empty-input behaviour.
---
## The idea in one sentence

**A higher-order function accepts a callable or returns one, allowing the same traversal to use different rules.**

## A practical example

A bookstore wants the total price of available copies. Remove sold-out items before calculating subtotals so the transformation receives only eligible rows.

**Study focus** — `Lambda functions and higher-order functions (map, filter, reduce)`

Use Python 3.11 or later in a local practice environment.

```python
from functools import reduce
rows = [(120, 2), (90, 0), (50, 3)]
stock = filter(lambda r: r[1] > 0, rows)
cost = map(lambda r: r[0] * r[1], stock)
print(reduce(lambda a, b: a + b, cost, 0))
```

## How it works

Filtering keeps two rows. Mapping gives 240 and 150. Reduction starts at zero and accumulates 390. A generator expression inside sum is simpler for this addition.

### A closer look

The order of operations affects both meaning and cost. Filtering a row before calculating a large derived value avoids work on discarded rows. Filtering after projection may lose the stock column needed for that decision. When a transformation needs several named intermediate values, replace a dense lambda with a def function. A useful function name lets an interviewer understand why a record qualifies.

## Treat a function as a value

At a bookstore, the same inventory can answer several questions. A purchasing manager wants to know which books have the fewest copies. The accounts team needs the stock value. A student needs a list ordered by price. Each task reads the same rows but applies a different operation. Python lets you pass the operation itself to another function.

```python
def stock_value(row):
    return row["price"] * row["copies"]

book = {"title": "Python", "price": 120, "copies": 2}
calculate = stock_value
print(calculate(book))
print(calculate is stock_value)
```

The first print gives 240 and the second gives True. Assigning the function to another name does not execute it. Parentheses with the book argument perform the call. This distinction explains one of the most common errors when working with callbacks. If an operation expects a callable, supply `stock_value`. If it expects a number, supply `stock_value(book)`.

A higher-order function accepts a function as an input, returns a function as a result or does both. The following helper accepts one row and two calculation rules. It demonstrates that Python can use a regular function and a lambda through the same calling convention.

```python
def compare(row, first, second):
    return first(row), second(row)

print(compare(book, stock_value, lambda row: row["price"]))
```

The tuple contains 240 and 120. The first value describes all available copies and the second describes one copy. The helper never needs to know the formula behind either operation.

## Read lambda expressions from left to right

The expression `lambda row: row["price"]` creates a function accepting one parameter. The part before the colon declares the parameter. The expression after the colon supplies the return value. A lambda can accept several arguments, including optional ones, but its body is one expression. A named function is often clearer when the calculation requires multiple decisions, validation or documentation.

```python
pairs = [(120, 2), (90, 0), (50, 3), (70, 5)]
by_price = sorted(pairs, key=lambda pair: pair[0])
by_value = sorted(pairs, key=lambda pair: pair[0] * pair[1])
print(by_price)
print(by_value)
```

The ascending price order starts with the 50-rupee book and ends with the 120-rupee book. The ascending inventory-value order starts with the sold-out book, whose subtotal is zero. The highest stock value belongs to the 70-rupee book because five copies are available. Define a key according to the question being answered.

A key function receives one item and returns a comparable value. A key returning a tuple can express two levels of sorting. For example, `lambda row: (-row[1], row[0])` orders higher stock counts first and then chooses the lower price among equal counts. Test tied values before deciding the ordering is complete.

## Trace a lazy pipeline one record at a time

Map transforms an item. Filter decides whether to pass it onward. Neither operation needs a complete output list when constructed. They return iterators, which do work as the caller asks for results. Add diagnostic prints to the functions to see the ordering.

```python
def available(row):
    print("check", row)
    return row[1] > 0

def value(row):
    print("multiply", row)
    return row[0] * row[1]

rows = [(120, 2), (90, 0), (50, 3)]
values = map(value, filter(available, rows))
print("ready")
print("first", next(values))
print("rest", list(values))
print("again", list(values))
```

The first visible line is ready. Creating the iterators has not yet evaluated the three rows. The first next call checks the first row and multiplies it. The request for the remaining list checks the second row, skips its multiplication and proceeds to the third. The final list is empty because the iterator is exhausted.

| Input | Predicate result | Transformed value | Running subtotal |
| --- | --- | --- | --- |
| 120 and 2 | True | 240 | 240 |
| 90 and 0 | False | No value | 240 |
| 50 and 3 | True | 150 | 390 |

The order of the operations affects the type seen by each callback. Moving map before filter would mean available receives a number rather than a pair. Attempting to read its second position would fail. When debugging a long pipeline, write down the expected shape before and after each stage.

## Understand reduce through the accumulator

Reduce carries a result from one step into the next. To compute the total, it starts with a number and combines that number with each subtotal. You can trace the same operation with a conventional loop before using the library helper.

```python
from functools import reduce

def add(total, amount):
    print("combine", total, amount)
    return total + amount

print(reduce(add, [240, 150], 0))
print(reduce(add, [], 0))
```

The first reduction combines zero with 240 and then 240 with 150. The result is 390. The second returns the initial zero without calling add. Omitting the initial value on an empty iterable raises TypeError. Select the starting value according to what combining an empty collection should mean.

For multiplication the identity is one, because multiplying by one preserves the first real factor. For finding a maximum, starting at zero would produce the wrong answer for a collection of negative temperatures. Use a meaningful no-data result or the built-in max with an appropriate default. A familiar built-in such as sum gives future readers a direct description of ordinary addition.

## Compare the same report written three ways

A loop is easy to instrument and can capture detailed rejection reasons. A generator expression can express a short calculation without storing an intermediate list. Map and filter let you connect named transformation functions that are already used elsewhere.

```python
def loop_total(rows):
    total = 0
    for price, count in rows:
        if count > 0:
            total += price * count
    return total

def expression_total(rows):
    return sum(price * count for price, count in rows if count > 0)

def pipeline_total(rows):
    in_stock = filter(lambda pair: pair[1] > 0, rows)
    return sum(map(lambda pair: pair[0] * pair[1], in_stock))

for sample in ([], [(20, 0)], [(120, 2), (90, 0), (50, 3)]):
    results = [fn(sample) for fn in
               (loop_total, expression_total, pipeline_total)]
    print(results)
    assert len(set(results)) == 1
```

The three results agree for every sample. Agreement alone cannot prove correctness because all three implementations could share the same misunderstanding. Add independent expectations of zero, zero and 390. Decide whether negative quantities represent invalid input or returns before accepting this rule in an inventory system. The current policy simply skips every nonpositive count.

## Lab exercise with two independent reports

A coordinator wants the total and the three most valuable lines. One option is to create a bounded list of subtotals and reuse it. For a large stream, another option is to maintain separate accumulators during a single traversal. This example deliberately uses a small list so the report can retain product names.

```python
rows = [("Python", 120, 2), ("SQL", 90, 0),
        ("HTML", 50, 3), ("Django", 70, 5)]
priced = [(name, price * copies)
          for name, price, copies in rows if copies > 0]
top = sorted(priced, key=lambda item: (-item[1], item[0]))[:3]
total = sum(amount for _, amount in priced)
print(top)
print(total)
assert total == 740
assert top[0] == ("Django", 350)
```

Django contributes 350, Python contributes 240 and HTML contributes 150. The combined value is 740. The empty-stock SQL row does not appear in the ranking. Alphabetical ordering provides a predictable secondary rule for ties. If displaying every product including sold-out items becomes a requirement, preserve those rows in the list and distinguish zero stock from a missing price.

**Interview follow-up. Is a lazy pipeline always faster?** Laziness can avoid work when a consumer needs only the first few results. A full traversal still evaluates every qualifying record and each Python callback adds some overhead. Compare equivalent outputs, run representative inputs and measure the entire operation. Timing only the construction of map would omit most of the actual computation.

**Extension.** Add a second book priced at 175 with two copies. Predict the order when its subtotal ties Django. Change the final sorting key to preserve arrival order for equal values and explain why the stable sorting guarantee is enough for that policy.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Lambda, Map, Filter and Reduce** | A second pass is empty | Recreate the iterator or deliberately retain a small list |
| [Python Function Arguments](/notes/python-full-stack/python-function-arguments/) | One call remembers another call's rows | Allocate a fresh collection inside each call |
| [Python Scope and Closures](/notes/python-full-stack/python-scope-and-closures/) | Callbacks all show the last label | Bind the current label when constructing each callback |

## Interview question

**Why does a second sum return zero?**

Map and filter produce iterators. The first reduction already consumed them.

## Practice exercise

Sort the rows by subtotal using a lambda key. Compare the result with sorting by unit price and explain the largest difference.

### Check your solution

The highest unit price is 120 while the largest subtotal is also the first row. Add a fourth row with five copies at 70 to separate the rankings.

## Key takeaways

- Recreate the iterator or deliberately retain a small list.
- A higher-order function accepts a callable or returns one, allowing the same traversal to use different rules.

**Next:** [Python Scope and Closures](/notes/python-full-stack/python-scope-and-closures/).
