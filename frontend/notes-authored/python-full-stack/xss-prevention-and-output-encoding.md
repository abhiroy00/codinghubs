---
title: XSS Prevention and Output Encoding
description: Output encoding keeps user-controlled text separate from executable page structure. A comment includes angle brackets as part of a programming question.
---
## The idea in one sentence

**Output encoding keeps user-controlled text separate from executable page structure.**

## A practical example

A comment includes angle brackets as part of a programming question.

**Study focus** — XSS prevention: output escaping, Content Security Policy

Use fictional accounts and local test fixtures for the following review.

```javascript
const output = document.createElement("p")
output.textContent = "Use <main> for primary content"
document.body.append(output)
```

## How it works

The browser creates one paragraph containing literal text. Avoid interpreting plain comments as HTML. Rich text needs a maintained sanitiser and explicit allowed elements. Validate link protocols separately.

### A closer look

An ordinary text node, an HTML attribute, a URL and a JavaScript literal are different output contexts. Escaping suitable for one is not enough for every other context. Prefer platform APIs that make the context clear. Introduce a restrictive CSP gradually with reporting and resolve legitimate compatibility problems before enforcement so essential page features keep working.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **XSS Prevention and Output Encoding** | A code lesson is interpreted as markup | Render plain learner content with text APIs |
| [SQL Parameters and Safe Queries](/notes/python-full-stack/sql-parameters-and-safe-queries/) | Names containing punctuation break lookup | Pass the name through a database parameter |
| [Environment Secrets in Python](/notes/python-full-stack/environment-secrets-in-python/) | A secret appears in a build | Revoke the exposed credential and remove client references |

## Interview question

**What does Content Security Policy add?**

It can limit permitted script sources and reduce the effect of an output mistake. It complements context-aware encoding.

## Practice exercise

Render an ordinary HTML lesson as plain text and inspect the child nodes. Confirm a tag shown as text creates no extra element.

### Check your solution

The angle brackets appear in visible text. The paragraph has a text child and contains no additional main landmark generated from the supplied example.

## Key takeaways

- Render plain learner content with text APIs.
- Output encoding keeps user-controlled text separate from executable page structure.

Further reading: [OWASP guidance on XSS Prevention and Output Encoding](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html).

## Module revision

From [Login Rate Limiting](/notes/python-full-stack/login-rate-limiting/)

**Why avoid relying only on network address?**

Shared networks group unrelated people and legitimate clients can change networks.

**Next:** [Environment Secrets in Python](/notes/python-full-stack/environment-secrets-in-python/).
