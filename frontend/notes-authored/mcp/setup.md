---
title: Prepare a Python MCP workspace
description: Download the classroom lab pack, prepare a Python virtual environment and check the official MCP SDK version before your first server lab.
---
You have installed a library, yet Python says it cannot find it. This often happens when the computer has several copies of Python. We will keep our lessons in one folder with one private set of packages.

## Download the classroom files

[Download the Python lab pack (ZIP)](/mcp-classroom.zip) and extract it before running any examples. The folder contains the worked solutions. Read START-HERE.txt for a quick demonstration. To build each file yourself, keep the solutions separate and follow the steps below in a new folder.

## Choose the right interpreter
Use a computer with Python 3.12 and permission to install the official Python SDK. An SDK is a collection of ready-made code that handles details like message formatting. A virtual environment is a separate place for this project's packages. It keeps the school website and our practice files independent.

Open PowerShell on Windows. Start in a folder where you can create files. Run each line separately. The first installation needs an internet connection. Once installed, the local examples use fictional records and run without an AI account.

## Trace the steps
```text
Project folder -> environment -> interpreter -> SDK
```

## Classroom walkthrough
```text
mkdir mcp-school
cd mcp-school
python --version
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install mcp==2.3.0
.\.venv\Scripts\python.exe -c "from importlib.metadata import version; print(version('mcp'))"
```
Check for Python 3.12 followed later by 2.3.0. These are different version numbers. The first identifies the language runtime. The second identifies the package. On macOS or Linux create the environment with python3.12 and use .venv/bin/python for both remaining commands.

## What to watch for
From here, when a lesson says python, use the full environment interpreter path above or select that interpreter in your editor. Name your own server school.py. A file called mcp.py could hide the installed package and confuse the import system.

## Teach it back
If the version command fails, first check which folder the terminal is using. A relative path starts at the current folder. Opening the editor in the right directory does not always move a terminal that was already open somewhere else on the computer.

## Quick interview check

**Does the package version equal the protocol date?**

No. One SDK release can support several dated editions. The client lab will print the negotiated protocol version separately.

## Practice at home
Close the terminal and reopen it. Find your folder again. Without installing anything, print the SDK version and explain to your partner which program ran that check.

[Read the reference](https://pypi.org/project/mcp/2.3.0/) · [Next lesson — Build a calculator MCP server](/notes/mcp/server/)
