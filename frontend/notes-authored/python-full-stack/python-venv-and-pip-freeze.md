---
title: Python venv and pip freeze
description: Create Python virtual environments on Windows, macOS and Linux. Verify pip paths, record requirements and rehearse rebuilding a project in a clean environment.
---
## The idea in one sentence

**A virtual environment provides a project-specific Python executable and package directory.**

## A practical example

Two course projects need different package versions. Creating an environment inside each project keeps one upgrade from changing the other project's imports.

**Study focus** — `Virtual environments: venv, pip freeze, requirements.txt`

Use Python 3.11 or later in a local practice environment.

```bash
python -m venv .venv
# POSIX shell
.venv/bin/python -m pip freeze
.venv/bin/python -c "print(__import__('sys').prefix)"
```

## How it works

Use the environment executable directly. On Windows the equivalent path is .venv\Scripts\python.exe. A fresh environment may print an empty package list. The prefix should point inside the project.

### A closer look

Activating an environment primarily adjusts shell lookup paths. Closing that terminal does not delete installed packages, and another terminal can still select the global interpreter. Never commit the environment directory as a portable dependency bundle. Record supported Python versions, direct dependencies and a reproducible installation method. Test recreation on the target operating system when packages contain compiled extensions.

## Follow a dependency from source code to the interpreter

Two teams share a training computer. The first maintains a reporting project and the second experiments with a new web framework. Each project needs a particular set of libraries. An upgrade made for the experimental project can unexpectedly change how the reporting project imports its dependencies when both use the same environment.

A virtual environment provides a separate Python environment with its own package installation location. It is created from a base Python installation. The environment uses that base runtime and typically has access to the standard library while maintaining its own site-packages directory. You can choose one environment for each project and run a different executable for each.

A virtual environment does not isolate files, network access or operating system permissions. Code started inside it still runs under your user account. Only use packages and scripts from sources you trust. A project environment is suitable for dependency management. Running untrusted submissions requires a separate isolation design.

## Draw the project layout before installing anything

Create a new practice folder called batch_tools. Keep your source and environment alongside each other so you can recreate the environment without touching your own files.

```text
batch_tools/
    app.py
    requirements.txt
    .gitignore
    .venv/
        pyvenv.cfg
        Scripts/ or bin/
        Lib/ or lib/
```

The directories under .venv vary by platform. The generated configuration file records information about the underlying Python installation. A project normally commits the source and dependency specifications. Exclude .venv from version control. When someone else clones the repository they should be able to recreate their own environment without receiving paths and binaries from your machine.

### Windows PowerShell

Start in an empty batch_tools directory and choose a supported installed Python version. These commands create an environment and inspect it without requiring shell activation. Use a new directory name if the project already has a working environment that you need to preserve.

```bash
py -3 -m venv .venv
.\.venv\Scripts\python.exe --version
.\.venv\Scripts\python.exe -m pip --version
.\.venv\Scripts\python.exe -m pip list
```

A typical pip version line includes the path to the installed pip package and a Python version. Check that the location belongs to the intended environment. If you prefer activation in a PowerShell session where scripts are allowed, the generated script is `.\.venv\Scripts\Activate.ps1`. Calling the executable directly also works when your institution restricts script execution.

### macOS and Linux

Use a Python 3 installation that includes the venv module. Some operating systems distribute the environment support separately. If creation fails, check the package requirements for the installed Python version before changing system-wide settings.

```bash
python3 -m venv .venv
./.venv/bin/python --version
./.venv/bin/python -m pip --version
./.venv/bin/python -m pip list
```

In a compatible shell, `source .venv/bin/activate` changes the current session's command search path. The command deactivate restores the previous shell configuration. Activation affects the current shell and commands launched through it. It does not automatically update another terminal or an already running notebook kernel.

## Verify the running process from inside Python

Save the next block as app.py. Run it once with the base Python executable and once with the executable inside .venv. Compare the outputs with your editor's Run command. This inspection is useful when a package installation appears successful but the application still cannot import it.

```python
from pathlib import Path
import sys
import sysconfig

print("Executable", sys.executable)
print("Environment", sys.prefix)
print("Base", sys.base_prefix)
print("Using venv", sys.prefix != sys.base_prefix)
print("Package location", sysconfig.get_path("purelib"))
print("Working directory", Path.cwd())
```

In a standard venv run, the environment prefix differs from the base prefix. The purelib path usually points inside the environment's package tree. The working directory can remain exactly the same between both runs, because changing an interpreter and navigating to another directory are independent actions.

| Observation | Interpretation | Next check |
| --- | --- | --- |
| Interpreter belongs to the project | The process selected the expected executable | Inspect installed package versions |
| Interpreter belongs to a different project | A previous configuration is still active | Change the IDE or terminal selection |
| Interpreter is correct but the import source is local | A local file may shadow the dependency | Inspect the imported module's file |
| The terminal works while a notebook fails | The notebook may use another kernel | Print sys.executable in a notebook cell |

## Understand direct and transitive dependencies

A direct dependency is a library the project deliberately imports or uses as a tool. That library can require other packages to perform its own work. Those are transitive dependencies from your project's perspective. A current environment might also contain temporary experiments and developer tools unrelated to the application.

Suppose your exercise uses the requests library to describe an HTTP request. You can practise preparing a request without sending any traffic to an external service. Install only in the new practice environment using the selected interpreter. Package installation itself normally needs network access or a trusted local wheel source.

```bash
python -m pip install requests
python -m pip show requests
python -m pip check
```

Here and in the following commands, python means the verified project executable. Replace it with the complete platform-specific path when running without activation. Pip check inspects compatibility of installed package requirements. A successful result says those declared requirements are satisfied. It cannot prove your application's behaviour matches a particular release.

```python
from importlib.metadata import version
import requests

prepared = requests.Request(
    "GET", "https://example.invalid/courses",
    params={"skill": "data science"}
).prepare()
print(version("requests"))
print(prepared.url)
assert "skill=data+science" in prepared.url
```

The prepared URL demonstrates an encoded space in the query. The call to prepare constructs the request locally. There is no send operation in the example. Record the installed version separately from the behaviour test so an upgrade can be assessed against both.

## Capture requirements without overwriting a maintained file

Pip freeze produces a requirements-style representation of installed distributions with some tooling exclusions. Run it inside a clean, intentionally prepared environment. Review the output before sharing it, especially if development installations refer to local paths or private package locations.

```bash
python -m pip freeze
python -m pip freeze > requirements.snapshot.txt
```

The second command writes to a new snapshot filename. Redirection can replace an existing file, so choose a new path when an earlier snapshot needs to be retained. For a project maintaining a curated list of direct dependencies, keep that source of intent separate from the full resolved environment snapshot. A long list of installed packages alone cannot tell a maintainer why the team chose each one.

A record of versions improves reproducibility, but Python version, operating system, CPU architecture and available package builds can still influence whether the installation succeeds. A dependency requiring a compiled extension may have a suitable wheel on one platform while another machine needs additional build tools.

## Rehearse a second installation

Create a second environment beside the first. Never use the original environment as proof that all necessary dependencies were captured. On Windows, run the following from the project directory.

```bash
py -3 -m venv .venv-check
.\.venv-check\Scripts\python.exe -m pip install -r requirements.snapshot.txt
.\.venv-check\Scripts\python.exe -m pip check
.\.venv-check\Scripts\python.exe app.py
```

On macOS or Linux the equivalent commands are below.

```bash
python3 -m venv .venv-check
./.venv-check/bin/python -m pip install -r requirements.snapshot.txt
./.venv-check/bin/python -m pip check
./.venv-check/bin/python app.py
```

Run the prepared-request example in the second environment as well. The executable path should change. Under matching platform conditions the installed requests version and the encoded query should agree. A missing dependency discovered in this rehearsal is a useful result because the issue can be repaired before another learner encounters it.

**Interview follow-up. Why avoid copying .venv to another computer?** Generated command launchers and configuration can contain paths specific to the original machine. Compiled files may depend on its runtime and architecture. Recreate the environment from a documented interpreter version and reviewed dependency specification, then run a small behaviour check. This tests what the next developer actually needs to reproduce.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Python venv and pip freeze** | A clean install lacks imports | Rebuild requirements using the intended project interpreter |
| [Python Regular Expressions](/notes/python-full-stack/python-regular-expressions/) | A partly valid ID passes | Use fullmatch for a whole-field rule |
| [Python Type Hints and mypy](/notes/python-full-stack/python-type-hints-and-mypy/) | Zero displays as missing | Narrow the optional type with an identity check |

## Interview question

**Does freezing ensure identical builds everywhere?**

It records installed versions, including indirect dependencies, but interpreter versions and platform-specific wheels can still differ.

## Practice exercise

Redirect freeze output to requirements.txt. Create a second environment and install from that file using pip install -r requirements.txt. Compare imports.

### Check your solution

The interpreter locations differ while the declared third-party package versions should match on compatible platforms. The environment directory itself is never required to recreate the installation.

## Key takeaways

- Rebuild requirements using the intended project interpreter.
- A virtual environment provides a project-specific Python executable and package directory.

**Next:** [Python Type Hints and mypy](/notes/python-full-stack/python-type-hints-and-mypy/).
