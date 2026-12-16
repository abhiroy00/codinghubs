"""Rebuild the classroom download from the code blocks in the MCP notebook."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]


def example(slug):
    lesson = root / "notes-authored" / "mcp" / f"{slug}.md"
    return lesson.read_text(encoding="utf-8").split("```python\n")[1].split("```")[0]


guard = 'if __name__ == "__main__":'
base, runner = example("server").split(guard)
parts = [example(name) for name in ("tools", "resources", "prompts")]
client = example("client")
files = {
    "school.py": base + "\n".join(parts) + "\n" + guard + runner,
    "check.py": client,
    "pipe.py": example("transports"),
    "shelf.py": example("python"),
    "messages.py": example("messages"),
    "data_lab.py": example("data"),
    "privacy.py": example("permissions"),
    "test_school.py": example("testing"),
    "local_http.py": example("deployment"),
    "remote_check.py": client.replace("Client(school)", 'Client("http://127.0.0.1:8765/mcp")'),
    "final.py": example("capstone"),
    "requirements.txt": "mcp==2.3.0\n",
    "START-HERE.txt": """MCP classroom labs | Coding Hub
https://codinghubs.in/notes/mcp/

Extract the folder first. Open a terminal there. Use Python 3.12.
Create a virtual environment using python -m venv .venv
Use .venv\\Scripts\\python.exe on Windows or .venv/bin/python on macOS
and Linux in place of python for the commands below.

python -m pip install -r requirements.txt
python check.py
python pipe.py
python -m unittest test_school
python final.py

Look for the count of zero for Ocean and two for Space.
school.py is the combined server from lessons 7 to 10.
For HTTP practice run python local_http.py in one terminal and
python remote_check.py in another. Stop the server with Ctrl+C.
Use only the fictional records provided. Keep this demo on localhost.
No model account, real student information or API keys are needed.
""",
}
for lesson, filename in [("host", "assistant"), ("agents", "agent"), ("rag", "retrieval")]:
    prefix = client.split("        print(c.protocol_version)")[0]
    files[filename + ".py"] = prefix + example(lesson) + "\nasyncio.run(main())\n"

with ZipFile(root / "public" / "mcp-classroom.zip", "w") as archive:
    for name, content in files.items():
        if name.endswith(".py"):
            compile(content, name, "exec")
        archive.writestr(ZipInfo("mcp-school/" + name), content)
