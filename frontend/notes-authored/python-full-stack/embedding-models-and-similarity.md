---
title: Embedding Models and Similarity
description: Embeddings represent text as vectors whose geometric relationships can indicate semantic similarity. A learner writes fee receipt while a handbook uses payment invoice.
---
## The idea in one sentence

**Embeddings represent text as vectors whose geometric relationships can indicate semantic similarity.**

## A practical example

A learner writes fee receipt while a handbook uses payment invoice.

**Study focus** — Embedding models: OpenAI embeddings, HuggingFace Sentence Transformers

The example uses illustrative data. A provider account is unnecessary for the exercise.

```python
from math import hypot
def cosine(a, b):
    return sum(x*y for x,y in zip(a,b,strict=True)) / (hypot(*a)*hypot(*b))
print(round(cosine([1,0], [4,3]), 2))
```

## How it works

The toy vectors have cosine similarity 0.8. Real embeddings require compatible query and document models. OpenAI offers hosted embeddings while Hugging Face Sentence Transformers can run locally. Guard against zero-length vectors.

### A closer look

For a unit-length query and unit-length candidates, dot product and cosine similarity induce the same ranking. Raw vector magnitudes can change a dot-product ranking when the vectors are not normalised. Match the index metric to the model's intended usage. A zero vector has no meaningful cosine direction and must be handled before division.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Embedding Models and Similarity** | Similarity changes after model replacement | Rebuild and validate the compatible index |
| [RAG Pipeline in Python](/notes/python-full-stack/rag-pipeline-in-python/) | Retrieval omits an important condition | Keep headings and exceptions with relevant passages |
| [Django PDF Question Answering](/notes/python-full-stack/django-pdf-question-answering/) | Citations refer to unreadable pages | Validate ingestion quality and the retrieved page set |

## Interview question

**Can vectors from different models be compared directly?**

Even equal dimension counts do not establish a shared coordinate system. Re-embed when changing incompatible models.

## Practice exercise

Compare parallel, perpendicular and opposite vectors. Explain why numerical similarity does not guarantee an identical policy meaning.

### Check your solution

For nonzero vectors the expected cosine values are one, zero and minus one respectively. A close semantic match can still refer to another version or an exception.

## Key takeaways

- Rebuild and validate the compatible index.
- Embeddings represent text as vectors whose geometric relationships can indicate semantic similarity.

## Module revision

From [LLM Function Calling](/notes/python-full-stack/llm-function-calling/)

**Who authorises the operation?**

Application policy decides. The model cannot grant itself new privileges through its arguments.

**Next:** [Django PDF Question Answering](/notes/python-full-stack/django-pdf-question-answering/).
