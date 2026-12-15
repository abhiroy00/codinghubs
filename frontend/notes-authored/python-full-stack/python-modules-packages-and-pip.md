---
title: Python Modules, Packages and pip
description: Create Python modules and packages, run scripts with python -m, understand __init__.py and pip, and diagnose import errors with a two-file example.
---
## The idea in one sentence

**A module provides a namespace and a package groups related modules under a common import path.**

## A practical example

A marks calculator and a reporting script both need a pass rule. Move that rule into academy/grades.py and create academy/__init__.py for a regular package.

**Study focus** — `Modules and packages: import, __init__.py, pip`

Use Python 3.11 or later in a local practice environment.

```python
# academy/grades.py
def passed(mark):
    return mark >= 50

# report.py in the parent directory
from academy.grades import passed
print(passed(50))
```

## How it works

Save the two labelled sections separately. Running report.py imports the function and prints True. Put demonstration calls behind a main guard to avoid running them during import.

### A closer look

Python normally caches an imported module in the current interpreter. A second import does not provide a fresh copy of its mutable configuration. Two modules importing each other during initialisation may see an incomplete namespace. Extract shared types or constants into a smaller dependency and move program startup into an explicit function. Importing a pricing module should never submit an order.

## Decide where a rule belongs

Three programs need the same decision about passing marks. One generates a classroom report, one imports scores and one serves an API. Copying the comparison into each file works on the first day. When a grading committee changes the threshold from fifty to fifty-five, a missed copy can give two different results for the same learner.

A module gives the rule a single importable location. A package groups related modules under a shared namespace. The useful boundary is a business responsibility that can be understood and tested on its own. A grade calculation should be importable without asking for terminal input, writing a file or connecting to an external service.

## Create a small package from an empty directory

Make a new folder called results_lab and open that folder in the editor. Create this layout exactly. The file named __init__.py can start empty. The regular package in this exercise uses that file deliberately, even though Python also supports namespace packages with other discovery rules.

```text
results_lab/
    academy/
        __init__.py
        grades.py
        report.py
    check_rules.py
```

Place the calculation below in academy/grades.py. Its public inputs are individual integer marks. The function returns a boolean for a valid score and rejects impossible values. The constant has a descriptive name so that a student reading the comparison can identify the policy.

```python
PASS_MARK = 50

def passed(score):
    if type(score) is not int or not 0 <= score <= 100:
        raise ValueError("Expected an integer mark from 0 to 100")
    return score >= PASS_MARK
```

Place the next block in academy/report.py. The leading dot in the import refers to the current package. This relationship is meaningful because Python will load report through its package name.

```python
from .grades import passed

def summary(scores):
    scores = list(scores)
    successes = sum(passed(score) for score in scores)
    return f"{successes} of {len(scores)} passed"

def main():
    print(summary([42, 50, 81]))

if __name__ == "__main__":
    main()
```

In the results_lab directory run `python -m academy.report` using the project's interpreter. The command should display 2 of 3 passed. The list conversion means the function can also accept a short generator and obtain a reliable count without iterating over it twice. For a very large source, count both records and passes during a single traversal instead.

The final file, check_rules.py, is a second consumer of the same logic. Save this block beside the academy directory.

```python
from academy.grades import passed
from academy.report import summary

assert passed(50)
assert not passed(49)
assert summary([49, 50]) == "1 of 2 passed"
assert summary([]) == "0 of 0 passed"
print("Four checks passed")
```

Running `python check_rules.py` should print only Four checks passed. If the ordinary classroom report also appears, inspect the guard around main. Code at the top level of an imported module can run during the first import, including any calls that were meant only for a demonstration.

## Understand the role of the module name

When Python runs a file as the main program, the executing module receives the special name __main__. When another module imports academy.report by its ordinary name, its __name__ is academy.report. The guard lets both uses share one definition while selecting the command-line entry behaviour only for direct execution.

| Invocation from results_lab | How Python finds the program | Expected behaviour |
| --- | --- | --- |
| `python check_rules.py` | Opens the script path | Imports the package and runs the checks |
| `python -m academy.report` | Resolves a package module | Provides package context for the relative import |
| `python academy/report.py` | Opens a file as an independent script | The relative import normally lacks a known parent package |
| `python -c "import academy.report"` | Imports the named module | Defines the functions without printing the report |

The third command is a useful controlled failure. The file is present and readable. The problem concerns the way it was launched. Preserve the package relationship by running the module with the -m option from the directory containing the package. Avoid hard-coding a classroom computer's absolute directory into the source.

## Choose an import style that tells the reader enough

An absolute import spells out the package path. A relative import can express a close relationship between neighbouring modules. Both forms are valid when their context is understood. At a public application boundary, an explicit package name often makes the dependency easier to recognise.

```python
import academy.grades as grades
from academy.grades import passed as is_passing

print(grades.PASS_MARK)
print(is_passing(72))
```

Run this after creating the package. The module alias makes the owner of PASS_MARK visible. The imported function alias makes the call read naturally. Importing every name with a wildcard makes it harder to discover which module provided a particular function, especially if two packages expose the same spelling.

A module's global variables belong to that module. Importing a constant into another file establishes a local binding there. If the source module later reassigns its constant, an earlier direct import does not automatically follow that new binding. Treat configuration that changes during execution as explicit application data rather than mutable imported constants.

## What happens during an import?

Python checks whether the requested module is already available in its module cache. On a normal first import it finds a loader, creates the module object and executes its top-level statements. A later import by the same qualified name in the same interpreter normally returns the cached object. This explains why editing a source file on disk may have no effect on a long-running interactive session until the process restarts.

An incomplete module can also cause trouble. Suppose grades imports report to print a message while report imports passed from grades. If grades has not finished defining passed, report asks for a name that does not exist yet. Break the cycle by moving presentation into report and keeping the grade rule independent. Moving an import inside a function can defer it but may leave the underlying dependency problem in place.

## Distinguish import names from installation names

Pip installs distributions into a Python environment. An import loads a module available to that interpreter. Many distributions and imports share a name, but some differ. A familiar example is the Pillow distribution, whose image tools are imported through PIL. Look up the intended package in the project's approved dependency list before installing a similarly named distribution.

```bash
python -m pip --version
python -m pip list
python -m pip show pip
python -c "import sys; print(sys.executable)"
```

These inspection commands do not add dependencies. Compare the interpreter path with the environment used by your editor. The academy package created in this lesson is local project code. Creating its directory and running from the correct project root is enough for this exercise. It does not require downloading a package called academy.

## Troubleshoot a misleading import error

A file named csv.py beside a script can take precedence over the expected standard library module in a typical script launch. Use a fresh practice directory and inspect the imported file before drawing conclusions.

```python
import csv
import sys

print("Interpreter", sys.executable)
print("CSV source", csv.__file__)
print("Reader present", hasattr(csv, "reader"))
```

A normal standard library installation should provide reader. If the displayed source points to an unrelated local exercise, give your local file a specific name such as read_attendance.py and restart the process. Installing another copy of a standard library module would leave the naming conflict unresolved.

**Interview follow-up. What belongs in __init__.py?** A small package can leave it empty. A carefully designed package can expose selected public names there. Avoid doing a database query, launching a server or requesting credentials merely because someone imported the package. Test the import in a new interpreter and verify that loading the package performs only the setup its callers actually require.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Modules, Packages and pip** | Importing a helper starts the program | Separate startup from module definitions |
| [Python Scope and Closures](/notes/python-full-stack/python-scope-and-closures/) | Callbacks all show the last label | Bind the current label when constructing each callback |
| [Python Text, CSV and JSON Files](/notes/python-full-stack/python-text-csv-and-json-files/) | A quoted comma creates another column | Use a CSV parser with newline handling |

## Interview question

**Why use python -m pip?**

It invokes pip through the selected interpreter, reducing confusion between multiple Python installations.

## Practice exercise

Add a second module that imports passed. Rename any local file named csv.py and explain how local files can shadow standard modules.

### Check your solution

Importing the shared module should produce no demonstration output. The standard csv module's file location should resolve outside the practice directory once the naming conflict is removed.

## Key takeaways

- Separate startup from module definitions.
- A module provides a namespace and a package groups related modules under a common import path.

**Next:** [Python Text, CSV and JSON Files](/notes/python-full-stack/python-text-csv-and-json-files/).
