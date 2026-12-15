---
title: JavaScript Arrays and Objects
description: Build a placement report with JavaScript filter, map and reduce. Handle empty results, inspect shared object references and test immutable updates and sorting.
---
## The idea in one sentence

**Array methods can select, transform and aggregate objects without editing the original collection.**

## A practical example

A placement dashboard totals only confirmed offers.

**Study focus** — JavaScript arrays and objects: methods and iteration

Use a practice page and the browser developer tools.

```javascript
const offers = [{pay: 4, ok: true}, {pay: 9, ok: false}]
const values = offers.filter(x => x.ok).map(x => x.pay)
console.log(values.reduce((sum, pay) => sum + pay, 0))
```

## How it works

Filtering leaves one object. Mapping extracts four and reduction adds it to zero. With no matches the initial accumulator supplies a useful answer.

### A closer look

The default sort converts values to strings, which can place 100 before 20. Supply a numeric comparator for salaries. Sorting an array directly also rearranges the source, which can unexpectedly change another view using it. Sort a copied array when you need both the original order and a ranked result. Test ties and missing salaries separately.

## Translate a reporting question into operations

A placement coordinator wants three numbers for a classroom exercise. How many offers are confirmed? What is the sum of the confirmed amounts? What is the average amount per confirmed offer? The source contains one record per offer. A learner may receive multiple offers. Counting confirmed offers therefore answers a different question from counting learners who received at least one.

For this practice dataset, amounts are fictional whole units. Each offer carries a unique ID, a learner ID, a numeric amount and a status. A nested object describes the interview arrangement. The nested value will help us observe exactly which parts of a record are shared when we make a copy.

```javascript
const records = [
  { id: "A", learner: 21, pay: 4, status: "confirmed",
    interview: { mode: "online" } },
  { id: "B", learner: 22, pay: 9, status: "pending",
    interview: { mode: "campus" } },
  { id: "C", learner: 21, pay: 6, status: "confirmed",
    interview: { mode: "campus" } },
  { id: "D", learner: 23, pay: 8, status: "confirmed",
    interview: { mode: "online" } }
];
```

Work through the records on paper before writing a loop. A, C and D qualify. Their amounts add to eighteen and the average is six. Learner 21 appears twice, so only two learners have confirmed offers. The pending amount of nine should have no effect on any of these results.

## Inspect each intermediate collection

```javascript
const confirmed = records.filter(row => row.status === "confirmed");
const amounts = confirmed.map(row => row.pay);
const combined = amounts.reduce((sum, amount) => sum + amount, 0);
const learners = new Set(confirmed.map(row => row.learner));

console.log(confirmed.map(row => row.id).join(","));
console.log(amounts.join(","));
console.log(combined, learners.size);
```

The output is `A,C,D`, then `4,6,8`, then `18 2`. Each operation changes a specific aspect of the data. Filtering decides membership while preserving the order of qualifying entries. Mapping selects the value needed for the next calculation. Reduction combines the values into one result. A Set keeps distinct learner identifiers.

| Stage | Result shape | Information still available |
| --- | --- | --- |
| Original records | Four objects | All statuses and interview modes |
| Confirmed records | Three objects | IDs, learners, amounts and modes |
| Amounts | Three numbers | Amounts and their order |
| Combined | One number | Sum only |

Once you project the objects down to numbers, their learner identifiers are no longer available in that result. If the next requirement is a total per learner, start from the confirmed objects. Trying to match amounts back to the original records by position breaks as soon as a pending record appears between two confirmed entries.

## Trace the accumulator by hand

The second argument to `reduce` supplies the starting value. In this case zero represents the total before the first confirmed amount has been processed. The callback must return the next accumulator on every iteration.

| Callback index | Incoming sum | Amount | Returned sum |
| --- | --- | --- | --- |
| 0 | 0 | 4 | 4 |
| 1 | 4 | 6 | 10 |
| 2 | 10 | 8 | 18 |

Try replacing the expression body with `{ sum + amount; }`. The block evaluates addition but never returns the result. The following invocation receives undefined as its incoming accumulator. A log inside the callback may show a sensible amount even while the final answer is wrong. Inspect both arguments and the return value when diagnosing a reduction.

An explicit starting value also makes an empty input predictable. Without an initial accumulator, reducing an empty array throws an error. With an initial zero the total is zero. The average still requires a separate decision, because there are no observations over which to divide that total.

## Make a reusable report with an empty state

```javascript
function placementReport(rows) {
  const accepted = rows.filter(row => row.status === "confirmed");
  const total = accepted.reduce((sum, row) => sum + row.pay, 0);
  const count = accepted.length;
  const people = new Set(accepted.map(row => row.learner));
  return {
    count,
    people: people.size,
    total,
    average: count === 0 ? null : total / count
  };
}

console.log(JSON.stringify(placementReport(records)));
console.log(JSON.stringify(placementReport([])));
```

```text
{"count":3,"people":2,"total":18,"average":6}
{"count":0,"people":0,"total":0,"average":null}
```

The report returns data that a user interface can format later. A null average means there were no qualifying observations. A real average of zero should display as zero. Use `report.average ?? "No confirmed offers"` to preserve that distinction. The logical OR operator would also replace a genuine zero.

Check the assumptions that the function makes about its input. A status with unexpected capitalisation will fail the exact comparison. An amount supplied as a string can turn addition into concatenation. A numeric learner ID and the same digits represented as a string count as distinct Set members. When records arrive from different sources, establish consistent types at the point where the data enters the application.

## Find shared references without corrupting the fixture

A new array can still share most of its contents with another array. Equality tests let us inspect this behaviour without changing the original sample.

```javascript
const selected = records.filter(row => row.status === "confirmed");
const copies = selected.map(row => ({ ...row }));

console.log(selected === records);
console.log(selected[0] === records[0]);
console.log(copies[0] === records[0]);
console.log(copies[0].interview === records[0].interview);
```

Expect false, true, false and true. The filtered collection has its own identity, yet its first member points to the original A record. Spreading that record into an object produces a new outer object. Its interview property still holds the previous reference.

Suppose the coordinator wants to preview moving interview A to campus. The original schedule must remain available for comparison. Copy each object along the path you intend to edit.

```javascript
const proposed = records.map(row => {
  if (row.id !== "A") return row;
  return {
    ...row,
    interview: { ...row.interview, mode: "campus" }
  };
});

console.log(records[0].interview.mode);
console.log(proposed[0].interview.mode);
console.log(proposed[1] === records[1]);
```

The original mode remains online, the proposed mode is campus and the unchanged B record is shared. The order of the properties matters. Spreading the incoming interview after setting the new mode would overwrite the proposed value with the original one.

## Group amounts by learner

A coordinator might want to see the distribution behind the combined figure. Use a Map when the key is a learner identifier and the value is a total that grows as more records arrive.

```javascript
function totalsByLearner(rows) {
  const totals = new Map();
  for (const row of rows) {
    if (row.status !== "confirmed") continue;
    const previous = totals.get(row.learner) ?? 0;
    totals.set(row.learner, previous + row.pay);
  }
  return totals;
}

const grouped = totalsByLearner(records);
console.log(JSON.stringify([...grouped]));
```

The result is `[[21,10],[23,8]]`. The first confirmed record creates an entry for learner 21. Record C retrieves the previous four and stores ten. Record D starts a separate entry. The function changes a local Map created for this call. The input objects stay untouched and a second call begins with an empty Map.

Add the values of the grouped result together. They should equal the confirmed total from the first report. This relationship provides a useful test even when there are hundreds of rows and you cannot calculate every learner's amount manually.

## Sort a display copy and test the report

```javascript
const ranking = [...confirmed].sort((a, b) => b.pay - a.pay);
console.log(ranking.map(row => row.id).join(","));
console.log(confirmed.map(row => row.id).join(","));

const report = placementReport(records);
console.assert(report.count === 3);
console.assert(report.people === 2);
console.assert(report.average === 6);
console.assert(placementReport([records[1]]).average === null);
console.assert([...grouped.values()].reduce((a, b) => a + b, 0)
  === report.total);
```

The ranking is D,C,A while the confirmed sequence remains A,C,D. Sorting modifies the array on which it runs. Copying the container first preserves the earlier ordering. A numeric comparator matters when amounts include multiple digits. Try a confirmed amount of twelve alongside four and compare a default sort of those numbers with a numeric sort.

**Interview follow-up. When would you combine the operations into one loop?** If a large report only needs totals, a single pass can avoid constructing several temporary arrays. If the interface also displays the filtered records, retaining that intermediate collection can simplify rendering. Compare the work each version performs and measure representative inputs before choosing a more complex implementation.

**What happens when two records have the same amount?** They remain separate offers. Using a Set of amounts would discard one and change the total. Use the field that actually identifies the thing being counted. For this exercise that means offer IDs for offers and learner IDs for people.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **JavaScript Arrays and Objects** | Salary order looks alphabetical | Give the numeric sort an explicit comparator |
| [Browser Events and Forms](/notes/python-full-stack/browser-events-and-forms/) | Enter skips validation | Handle the form submission path consistently |
| [Promises and Async JavaScript](/notes/python-full-stack/promises-and-async-javascript/) | One rejection blanks every panel | Handle independent panel outcomes separately |

## Interview question

**Does filter clone each object?**

The returned array holds references to the same objects, so nested mutation can leak.

## Practice exercise

Use map and object spread to increase each confirmed amount. Show the original array stays unchanged.

### Check your solution

The revised array should contain a new object for every changed offer. Reading the original confirmed amount afterwards must still give four and the unconfirmed amount should be unchanged.

## Key takeaways

- Give the numeric sort an explicit comparator.
- Array methods can select, transform and aggregate objects without editing the original collection.

**Next:** [Promises and Async JavaScript](/notes/python-full-stack/promises-and-async-javascript/).
