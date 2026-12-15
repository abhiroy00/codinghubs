---
title: JavaScript Bindings and Arrows
description: Trace let, const and var in a JavaScript invoice calculator. Practise arrow returns, loop closures, lexical this and tests for accidental changes to input data.
---
## The idea in one sentence

**JavaScript distinguishes block-scoped let and const from function-scoped var.**

## A practical example

An invoice updates a running total while keeping the original list binding stable.

**Study focus** — JavaScript ES6+: var, let, const, arrow functions

Use a practice page and the browser developer tools.

```javascript
const fees = [100, 250]
let total = 0
fees.forEach(fee => { total += fee })
console.log(total)
```

## How it works

The callback receives each fee and the final total is 350. The const binding prevents reassignment but the array itself can still change.

### A closer look

For a loop that schedules delayed callbacks, a let declaration in the loop header creates a distinct binding each iteration. With var all callbacks can see the counter after the loop has finished. Predict the logged numbers for three callbacks before running them. This behaviour follows lexical binding rules and is independent of the actual timer delay.

## Follow a value through an invoice

A workshop coordinator enters two fees, 100 and 250. The total displayed beside the form should be 350. Later the coordinator adds a third fee and asks for a fresh calculation. A useful first question is which values should persist between calculations. The list belongs to the form. The running total belongs to one calculation. A callback needs to see that calculation's total while it processes each row.

Think of a binding as a name associated with a value in a particular scope. When JavaScript evaluates `total += fee`, it looks up two names. The callback parameter gives it the current fee. The surrounding function provides the running total. The expression reads the old total, performs addition and writes the result back through the same binding.

Use a fresh browser console or save each independent example in a separate script. Repeating a top-level declaration in the same script can produce a declaration error before any calculation starts.

```javascript
function invoiceTotal(amounts) {
  let running = 0;
  amounts.forEach((amount, index) => {
    const before = running;
    running += amount;
    console.log(index, before, amount, running);
  });
  return running;
}

const workshopFees = [100, 250];
console.log("First", invoiceTotal(workshopFees));
workshopFees.push(75);
console.log("Second", invoiceTotal(workshopFees));
console.log("Empty", invoiceTotal([]));
```

Predict the output before you run it. Each row inside the callback contains the position, the previous balance, the amount added and the new balance.

```text
0 0 100 100
1 100 250 350
First 350
0 0 100 100
1 100 250 350
2 350 75 425
Second 425
Empty 0
```

The first row of the second call begins at zero again. Each function invocation creates a fresh local environment. Moving `running` above the function would allow the second calculation to start at 350 and incorrectly produce 775. A single demonstration with two fees would miss that defect. Repeating a calculation with the same input is a useful way to detect unwanted state.

## Choose a declaration by the operation you intend

| Declaration | Scope in an ordinary function | Before the declaration executes | Later assignment |
| --- | --- | --- | --- |
| const | Enclosing block | Reading throws ReferenceError | Rejected |
| let | Enclosing block | Reading throws ReferenceError | Allowed |
| var | Enclosing function | Initially undefined for a fresh local | Allowed |

The variable `before` gets a fresh value every time the callback runs. It can still be a constant because each invocation creates a new binding. The name `running` must accept assignments throughout one invocation. The name `workshopFees` can remain constant while the coordinator appends another amount to the referenced array.

Try this identity experiment in isolation.

```javascript
const original = [100, 250];
const alias = original;
const copy = [...original];

alias.push(75);
console.log(original.length, copy.length);
console.log(original === alias, original === copy);
```

The lengths are three and two. The equality checks produce true and false. Assigning the array to another name preserves its identity. Spreading the numbers into a new array creates an independent outer container. If each entry were an object, the new array would still contain references to the original objects. The [arrays and objects lesson](/notes/python-full-stack/javascript-arrays-and-objects/) explores that distinction with placement records.

## Understand the error before initialisation

A coordinator adds a special discount for one workshop. There is already a default discount outside the block. Predict which discount the first log inside the block will read.

```javascript
const discount = 10;
if (true) {
  try {
    console.log(discount);
  } catch (error) {
    console.log(error.name);
  }
  const discount = 25;
  console.log(discount);
}
console.log(discount);
```

The output is `ReferenceError`, then 25, then 10. The inner declaration makes its name local throughout the block. Execution reaches the first read before it reaches the initialiser. The interval in which this binding exists but cannot yet be read is called the temporal dead zone. JavaScript does not continue searching for the outer value after finding the uninitialised local binding.

Using different names can make the business rule easier to inspect. A calculation such as `const appliedDiscount = specialRate ?? defaultRate` lets a reader see both alternatives. The nullish operator also keeps a valid special rate of zero. A logical OR fallback would treat zero as falsy and mistakenly apply the default.

## Compare concise and block arrow bodies

An arrow with an expression body returns the expression's value. Adding braces introduces a statement block, which requires an explicit return when the caller needs a result. This small edit often matters when a learner adds a diagnostic log to a working calculation.

```javascript
const twice = amount => amount * 2;
const missing = amount => { amount * 2; };
const traced = amount => {
  console.log("Input", amount);
  return amount * 2;
};
const makeRow = (label, amount) => ({ label, amount });

console.log(twice(75));
console.log(missing(75));
console.log(traced(75));
console.log(makeRow("Materials", 75).amount);
```

The first call returns 150. The second evaluates a multiplication and then reaches the end of the function, returning `undefined`. The third prints the input before returning 150. The last expression reads 75 from the new object. Parentheses around the object literal tell the parser to treat the braces as part of an expression.

Why did the opening example work without a return inside `forEach`? Its callback changes the surrounding total. The iteration method ignores the callback's return value. A transformation using `map` collects each return value. Replace `twice` with `missing` in `[100, 250].map(twice)` and inspect the two undefined entries. The loop ran successfully while the transformation produced no useful amounts.

## Build delayed row actions with closures

A receipt has three buttons. Each should open the record corresponding to its row. We can reproduce the important part without creating actual buttons. Store three functions during a loop and call them only after the loop finishes.

```javascript
function makeReaders() {
  const shared = [];
  const separate = [];

  for (var i = 0; i < 3; i++) {
    shared.push(() => i);
  }
  for (let j = 0; j < 3; j++) {
    separate.push(() => j);
  }
  console.log("After loops", i, typeof j);
  return { shared, separate };
}

const readers = makeReaders();
console.log(readers.shared.map(read => read()).join(","));
console.log(readers.separate.map(read => read()).join(","));
```

The first log reports 3 and the string `undefined` in a clean environment. The shared readers produce `3,3,3`. They all refer to the same function-scoped variable, which reached three before the condition failed. The separate readers produce `0,1,2`. The loop with a lexical declaration creates a distinct iteration binding for each of these closures.

The returned functions retain access to their surrounding bindings after `makeReaders` has returned. This behaviour is a closure. For a real receipt, capture a stable row identifier when creating the action. An array position might refer to a different workshop after the user sorts the invoice. Correctly capturing the original index solves the scope problem while leaving that separate identity problem unresolved.

## Decide who supplies this

Consider a calculator that applies the same materials charge to every workshop. A method call can supply the calculator as its receiver. An arrow inside that method can reuse the receiver when the array calls the transformation.

```javascript
const calculator = {
  extra: 25,
  amountsWithMaterials(amounts) {
    return amounts.map(amount => amount + this.extra);
  }
};

console.log(calculator.amountsWithMaterials([100, 250]));
const other = { extra: 10 };
console.log(calculator.amountsWithMaterials.call(other, [100, 250]));
```

The first result contains 125 and 275. The second contains 110 and 260. The ordinary method receives a different receiver on the second call. Each inner arrow uses the `this` of the surrounding method invocation. Defining the outer method itself as an arrow would remove that ability to select a receiver at call time.

**Interview follow-up. How would you simplify this if the charge always comes from a form field?** Pass the charge explicitly to a function such as `(amounts, extra) => amounts.map(amount => amount + extra)`. The caller can supply zero, ten or twenty-five without constructing a receiver. This is especially convenient for a unit test.

## Test the assumptions behind addition

A browser input's value usually arrives as text. Calling the original calculator with `["100", "250"]` produces the string `"0100250"` because addition starts concatenating strings. Inspect the types at the boundary where values enter the calculation. For this whole-unit exercise, reject blank strings, convert each remaining value with `Number` and require a non-negative safe integer before adding it.

Try zero, a blank, a fractional amount and an ordinary fee. Zero is a valid amount under this rule. A blank needs a separate check because converting an empty string with `Number` gives zero. Keep those tests alongside the repeated-call and empty-list cases. They cover different sources of error even though the visible symptom in every case is an unexpected invoice total.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **JavaScript Bindings and Arrows** | Callbacks share the last index | Use a block-scoped iteration variable |
| [Bootstrap Grid and Utilities](/notes/python-full-stack/bootstrap-grid-and-utilities/) | Columns ignore the expected breakpoint | Verify loaded CSS and the surrounding row |
| [DOM Selection and Updates](/notes/python-full-stack/dom-selection-and-updates/) | A selector returns null | Verify element existence and script execution order |

## Interview question

**Why can an arrow behave differently as a method?**

It captures this from its enclosing scope instead of receiving a method receiver.

## Practice exercise

Replace the callback with a for loop. Compare access to a var index and a let index outside the loop.

### Check your solution

A var index is visible in the surrounding function after the loop. Reading a block-scoped loop index outside its scope should raise a reference error.

## Key takeaways

- Use a block-scoped iteration variable.
- JavaScript distinguishes block-scoped let and const from function-scoped var.

**Next:** [DOM Selection and Updates](/notes/python-full-stack/dom-selection-and-updates/).
