---
title: Python Setup and Running Scripts
description: Install Python, choose an interpreter in VS Code or PyCharm and run your first script. Diagnose path, package and working directory errors with a local lab.
---
## The idea in one sentence

**An interpreter executes a script, while an editor decides which interpreter and working directory to use.**

## A practical example

A lab computer runs your file in a terminal but PyCharm cannot find a package. Print the actual executable before reinstalling anything.

**Study focus** — `Python installation, IDEs (VS Code, PyCharm), and running scripts`

Use Python 3.11 or later in a local practice environment.

```python
import sys
from pathlib import Path
print(sys.executable)
print(Path.cwd())
print(6 * 7)
```

## How it works

Expect an executable path, a directory and 42. Save as check.py. Run python check.py and compare both paths with the Run button in VS Code or PyCharm.

### A closer look

A red import underline is a clue about the editor's analysis environment. A ModuleNotFoundError in a terminal describes the running interpreter. Compare both with python -m pip show followed by the package name. If the executable matches but a local data file still fails, build its path from Path(__file__).resolve().parent when the file belongs beside the script. A file selected by the user may instead be relative to the launch directory.

## Follow a single Run command

Picture a classroom with three copies of a textbook. Your teacher gives you the correct exercise number, but your copy is an earlier edition. You can turn to the specified page and find a completely different problem. A Python command works much the same way. The script is the exercise. The selected interpreter determines which version of the language and which installed libraries are available.

When you enter `python check.py` in a terminal, several different programs participate. Keeping them separate makes errors much easier to diagnose.

1. Your shell looks for a command named python. The search depends on your operating system, command aliases and the directories in PATH.
2. The selected executable starts a Python process. It receives the script name as an argument.
3. Python opens the file relative to the working directory unless you provided an absolute path. It parses the source before executing the module.
4. Top-level statements run in order. Each import has to resolve in the environment of this running process.
5. Output goes to the process's output streams. A normal terminal displays both ordinary output and error messages, although other programs can capture them separately.

If the shell cannot find Python, your script has not run. If Python reports that it cannot open your script, installing another copy of a library cannot help. If the program prints a greeting and then raises an exception, at least part of your own code has already executed. The earliest successful step narrows the investigation.

## Install and verify Python on your computer

Use a supported Python 3 release compatible with your project. These examples use Python 3.11 or newer. On a shared college computer, start by checking the existing installation. You can run the introductory examples with the standard library and a local folder where you have permission to save files.

### Windows and PowerShell

Open a fresh PowerShell window. Try the first command below. If the Python launcher is unavailable, check the second command independently. A machine can support one command without the other.

```bash
py -3 --version
python --version
```

If neither command starts an interpreter, install Python 3 from the Python Software Foundation's distribution for Windows or use the installation provided by your institution. Reopen PowerShell after installation. An existing terminal can retain the environment it received at startup.

Use `Get-Command python` in PowerShell to see what the shell resolves. When using the launcher, try `py -3 -c "import sys; print(sys.executable)"`. Record the path. If the two commands select different installations, use the one that matches your course environment consistently.

### macOS and Linux

Check `python3 --version` in a terminal. On macOS you can install a separate Python distribution for development. On Linux use your distribution's supported packages for Python 3 and virtual environments. Leave the operating system's own interpreter intact. System utilities may depend on its exact version.

```bash
python3 -c "import sys; print(sys.executable)"
python3 -m pip --version
```

The second line identifies pip through a particular Python interpreter. If it fails, record which executable succeeded on the previous line. On some Linux installations the environment tools are packaged separately. Follow the distribution's installation procedure rather than making global changes to a managed environment.

## Create your first project directory

Choose a writable location, create a folder called `attendance-lab` and open that folder in the editor. Create a plain text file named `attendance.py`. Check the extension carefully if the file manager hides known extensions. A file saved as attendance.py.txt may look convincing until the interpreter tries to open it.

```python
planned = 12
attended = 9
rate = attended / planned
print(f"Attended {attended} of {planned} sessions")
print(f"Attendance: {rate:.1%}")
```

Expected output follows.

```text
Attended 9 of 12 sessions
Attendance: 75.0%
```

The first two lines assign integers. Division produces 0.75. The formatting instruction displays that value as a percentage with one decimal place. The underlying number remains a fraction. Save the file, change the attended value to 10, and predict the second line before running again. You should see 83.3%. If the output still shows 75%, check the file being executed and whether your edit was saved.

### Set up a project environment

A project environment gives you a stable executable to select in both editors. From the project directory on Windows, run the following in PowerShell.

```bash
py -3 -m venv .venv
.\.venv\Scripts\python.exe attendance.py
```

On macOS or Linux, use these commands instead.

```bash
python3 -m venv .venv
./.venv/bin/python attendance.py
```

Calling the executable directly removes any uncertainty about which environment is active. Activation is a convenient shortcut when working interactively. It is optional for these examples. For recreating a complete dependency set, continue to [virtual environments and pip freeze](/notes/python-full-stack/python-venv-and-pip-freeze/).

## Configure VS Code and PyCharm

In VS Code, install the Python extension if it is missing. Open the command palette, find the Python interpreter selection command and choose the executable inside this project's .venv directory. Open attendance.py and run the Python file in a terminal. Check the command it actually issued. An existing terminal may have been opened before the interpreter selection changed.

In PyCharm, open the same folder as a project. Choose the existing local interpreter under .venv in the project's Python interpreter settings. Open the run configuration for attendance.py and inspect the script path and working directory. Choose the attendance-lab directory for the exercise. A run configuration can keep older settings even after another file becomes active.

| Check | What should agree | What may differ |
| --- | --- | --- |
| Python executable | The selected project environment | The way each editor labels it |
| Script | The saved attendance.py file | The active editor tab |
| Working directory | The directory intended for relative input | The editor's project root if explicitly overridden |
| Result | Identical numbers for the same saved inputs | Terminal colours and launch messages |

## Lab exercise with two working directories

Create a text file named `batch.txt` beside attendance.py. Put the single word Weekend in it and save it as UTF-8. Save the following program as `locate.py` in the same directory.

```python
from pathlib import Path

beside_script = Path(__file__).resolve().parent / "batch.txt"
from_terminal = Path.cwd() / "batch.txt"

print("Same location:", beside_script == from_terminal)
print("Batch:", beside_script.read_text(encoding="utf-8").strip())
print("Local copy exists:", from_terminal.is_file())
```

First run locate.py from inside attendance-lab. Then open a terminal in its parent directory and run the same file using its relative path, for example `python3 attendance-lab/locate.py` on Linux. Assume there is no other batch.txt in the parent directory.

| Observation | Inside the project | From its parent |
| --- | --- | --- |
| Same location | True | False |
| Batch | Weekend | Weekend |
| Local copy exists | True | False |

The actual script stays where you saved it. The starting location of the process changes. The distinction is useful when building a command-line importer. A template shipped beside the program should resolve consistently. A spreadsheet specified by a person using that importer should normally resolve relative to their terminal if they supplied a relative path.

## Read a traceback from the bottom up

Change planned to zero in attendance.py. The last line of the error identifies ZeroDivisionError. The preceding file and line information identifies the division. Python has already parsed the program and reached the calculation. Restore the original input before the next experiment.

Now remove a closing parenthesis in the last print statement. A SyntaxError can prevent even the first print from running because the entire script needs to parse. Restore the parenthesis. Finally, run the program in a new process. A fresh process rules out variables left over from earlier interactive experiments.

**Interview follow-up. Why might an expression display a number in a Python shell but show nothing in a script?** The interactive interpreter displays the value of an expression automatically in ordinary use. A script can evaluate an expression and discard its result. Use print for deliberate terminal output and return a value when another function needs the result.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python Setup and Running Scripts** | Editor imports fail | Compare sys.executable before changing installed packages |
| [Python Operators and Precedence](/notes/python-full-stack/python-operators-and-precedence/) | A denominator can be zero | Guard the calculation before evaluating either division |
| [Python Variables and Data Types](/notes/python-full-stack/python-variables-and-data-types/) | A roll number loses its zeroes | Keep identifiers as text throughout the import |

## Interview question

**Why can two runs disagree?**

Each executable has its own package search path and the launch directory controls relative filenames.

## Practice exercise

Select the project interpreter in both editors. Launch the same file from its parent folder and explain which printed value changes.

### Check your solution

The script path selects a file while the working directory depends on how it was launched. Both editors should agree on the intended executable even when the current directory differs.

## Key takeaways

- Compare sys.executable before changing installed packages.
- An interpreter executes a script, while an editor decides which interpreter and working directory to use.

**Next:** [Python Variables and Data Types](/notes/python-full-stack/python-variables-and-data-types/).
