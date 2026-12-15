---
title: What Is Generative AI?
description: A beginner-friendly tour of Generative AI — how AI moved from hand-written rules to machine learning, deep learning and foundation models, the difference between generative and discriminative models, and the GenAI family tree of LLMs, diffusion models, GANs, VAEs and multimodal models.
---

## The idea in one sentence

**Generative AI is the kind of artificial intelligence that creates new content — text, code, images, audio, video — by learning the patterns of huge amounts of existing data and then producing fresh examples that follow those patterns.**

A spam filter *decides* whether an email is spam. A generative model *writes* the email. That shift — from judging content to producing it — is what made tools like ChatGPT, Claude, Gemini, Midjourney and GitHub Copilot feel so different from earlier AI.

## A real-life picture: the student who learns to cook

Imagine two students in a cooking class.

- **Student A** tastes a dish and says "this is North Indian" or "this is South Indian". She has learned to **classify**. Useful — but she cannot cook.
- **Student B** has eaten thousands of dishes and watched how they are made. Ask her for "a quick Monday dinner with paneer and spinach, not too spicy", and she **creates a new recipe** that has never existed but tastes right, because she understands the patterns of flavours, steps and ingredients.

Student A is **discriminative AI**. Student B is **generative AI**. Both learned from examples; only one can make something new.

## A short history: how we got here

```text
 1950s–1980s        1990s–2000s          2012–2017              2017–2020              2020–today
 Rule-based   ─►    Machine        ─►    Deep learning    ─►    Transformers     ─►    Foundation models
 "expert            learning             (neural networks       (attention,           & Generative AI
  systems"          (learn patterns      on GPUs, images,       BERT, GPT)            (ChatGPT, Claude,
                    from data)           speech)                                       Gemini, Llama…)
```

### 1. Rule-based AI (1950s–1980s)

Programmers wrote every rule by hand: *"IF the temperature is above 38 °C AND the patient has a cough THEN suggest flu."* These **expert systems** worked in narrow areas but broke easily — the real world has too many exceptions to write down.

### 2. Machine learning (1990s–2000s)

Instead of writing rules, we gave computers **examples with answers** and let them find the rules themselves. Show a model 10,000 emails labelled "spam" or "not spam", and it learns which words and patterns matter. Algorithms like decision trees, support vector machines and logistic regression powered search ranking, credit scoring and recommendations.

### 3. Deep learning (2012 onwards)

**Neural networks** with many layers, trained on GPUs and large datasets, suddenly became very good at perception: recognising objects in photos (the 2012 ImageNet breakthrough), understanding speech, translating text. They learned features automatically instead of needing humans to engineer them.

### 4. The transformer (2017)

The paper *Attention Is All You Need* introduced the **transformer**, an architecture that reads all the words of a sentence together and learns which words matter to each other. Transformers trained far faster and scaled far better than earlier sequence models. Module 2 explains them in depth.

### 5. Foundation models and the GenAI wave (2020 onwards)

Researchers discovered that **bigger transformers trained on more data kept getting better** — and started showing abilities nobody explicitly programmed: writing essays, answering questions, writing code, translating. When these models were tuned to follow instructions and released as chat products (ChatGPT in late 2022 was the turning point for public awareness), Generative AI went mainstream. Today the same idea powers text, image, audio and video generation.

## Generative vs discriminative AI

| | Discriminative AI | Generative AI |
| --- | --- | --- |
| Question it answers | "Which category is this?" / "What number fits?" | "What could a new example look like?" |
| Learns | The **boundary** between classes, P(label \| input) | The **pattern of the data itself**, P(data) or P(next part \| previous parts) |
| Output | A label, score or number | New text, image, audio, code |
| Example | Is this X-ray normal? Will this customer churn? | Write a discharge summary. Draw a product mock-up. |
| Typical models | Logistic regression, random forests, image classifiers, BERT-style classifiers | GPT-style LLMs, diffusion models, GANs, VAEs |

A helpful way to remember it: discriminative models **draw a line** between groups; generative models **learn the whole landscape** well enough to create new points in it.

They also work together. A generative chatbot may use a discriminative classifier to detect toxic messages before replying (Module 14).

## The GenAI family tree

```text
                              Generative AI
       ┌───────────────┬──────────────┼───────────────┬──────────────────┐
   Language models   Diffusion      GANs            VAEs            Multimodal models
   (LLMs)            models                                         (text + image +
   text & code       images, video  images (older)  compression,    audio + video)
                     audio                          generation
```

### Large language models (LLMs)

Models trained to **predict the next token** (a word or word-piece) in a sequence. Repeating that prediction produces paragraphs, code, translations and answers. Examples of model families: GPT (OpenAI), Claude (Anthropic), Gemini (Google), Llama (Meta), Mistral, Qwen, DeepSeek, Phi (Microsoft). Most of this course is about using LLMs well.

### Diffusion models

Image (and video and audio) generators that learn to **remove noise step by step**. During training they watch clean images being gradually turned into static; then they learn to reverse the process. Starting from pure noise and guided by a text prompt, they "sculpt" an image. Stable Diffusion, DALL·E, Midjourney and Imagen use diffusion ideas. Module 10 covers them in depth.

### GANs (Generative Adversarial Networks)

Two networks play a game: a **generator** makes fake images and a **discriminator** tries to spot fakes. Each improves by competing with the other — like a counterfeiter and a police detective getting better together. GANs (2014) produced the first strikingly realistic faces ("this person does not exist"), but are hard to train and have largely been overtaken by diffusion models for general image generation. They remain useful for fast, specialised tasks such as super-resolution.

### VAEs (Variational Autoencoders)

An **encoder** compresses data into a small "latent" code, and a **decoder** rebuilds it. Because the latent space is smooth, you can sample new points and decode them into new examples. VAEs are a key part of Stable Diffusion: the diffusion happens in the VAE's compressed latent space, which makes it far cheaper.

### Multimodal models

Models that handle **several kinds of data** — reading images and text together, listening to audio, watching video, and sometimes producing images or speech. Modern frontier assistants are multimodal: you can upload a photo of a handwritten maths question and get a step-by-step explanation. Module 13 covers them.

## What makes modern GenAI possible

Three ingredients came together:

1. **Data** — trillions of words of text, billions of images with captions, huge code repositories.
2. **Compute** — GPUs and specialised chips that can train models with billions of parameters.
3. **Architecture and techniques** — transformers, diffusion, and methods for aligning models with human instructions (RLHF and related techniques — see [foundation models and RLHF](/notes/generative-ai-masters/foundation-models-and-rlhf/)).

## What GenAI is good at — and what it is not

| Good at | Weak at (on its own) |
| --- | --- |
| Drafting, summarising, rewriting, translating | Guaranteed factual accuracy (it can "hallucinate") |
| Explaining concepts at any level | Knowing about events after its training data |
| Writing and reviewing code | Exact arithmetic on large numbers |
| Extracting structure from messy text | Remembering past conversations unless you give them back |
| Generating images, audio and video from descriptions | Taking responsibility — humans must review high-stakes output |

The rest of this program is about closing the gaps: grounding answers in your own documents (RAG), giving models tools (agents), customising them (fine-tuning), and deploying them safely.

## A tiny taste: generation is "predict what comes next"

You can feel the core idea with a toy example. This program learns which word tends to follow which in a few sentences, then generates new text by repeatedly picking a likely next word:

```python
import random
from collections import defaultdict

corpus = (
    "students learn python . students learn generative ai . "
    "generative ai writes text . generative ai draws images . "
    "python helps students build ai apps ."
).split()

next_words = defaultdict(list)
for current, following in zip(corpus, corpus[1:]):
    next_words[current].append(following)

random.seed(7)
word, sentence = "students", ["students"]
while word != "." and len(sentence) < 12:
    word = random.choice(next_words[word])      # pick a word that has followed this one before
    sentence.append(word)
print(" ".join(sentence))                       # e.g. "students learn generative ai draws images ."
```

This "bigram" model only looks at the previous word, so it quickly produces nonsense. A real LLM looks at **thousands of previous tokens at once**, has **billions of learned parameters**, and has seen **trillions of words** — but the basic loop of *predict the next piece, append it, repeat* is the same.

## Common misconceptions

- **"GenAI understands like a human."** It is extremely good at patterns in data; it does not have human experience or guaranteed reasoning.
- **"It searches the internet for every answer."** Only if the application gives it a search tool. Otherwise it answers from what it learned during training.
- **"Bigger models are always better."** Smaller models are often faster, cheaper and good enough for focused tasks.
- **"AI will replace every job."** It changes many jobs: people who can direct, check and build with AI become more valuable (see [use cases and careers](/notes/generative-ai-masters/genai-use-cases-and-careers/)).

## Interview questions to practise

**1. What is the difference between generative and discriminative models?**
Discriminative models learn to separate classes and predict a label given an input; generative models learn the patterns of the data itself so they can create new examples — new text, images or audio.

**2. Why did transformers change AI?**
They process all tokens of a sequence in parallel using attention, which captures long-range relationships and trains efficiently on GPUs, so they scale to huge datasets and model sizes — the basis of today's LLMs.

**3. Name the main families of generative models and one use of each.**
LLMs for text and code, diffusion models for images and video, GANs for fast specialised image tasks such as super-resolution, VAEs for compressed latent spaces (used inside Stable Diffusion), and multimodal models for combined text, image and audio understanding.

**4. What three ingredients made modern GenAI possible?**
Massive datasets, large-scale compute (GPUs/TPUs), and architectures and training techniques such as transformers, diffusion and instruction alignment.

**5. Give one strength and one weakness of LLMs.**
Strength: fluent drafting, summarising and explaining. Weakness: they can produce confident but false statements (hallucinations), so important outputs need grounding and review.

## Key takeaways

- Generative AI creates new content; discriminative AI classifies or predicts.
- AI evolved from hand-written rules to machine learning, deep learning, transformers and foundation models.
- The main GenAI families are LLMs, diffusion models, GANs, VAEs and multimodal models.
- Data, compute and the transformer architecture made the GenAI wave possible.
- GenAI is powerful but imperfect — the rest of this program teaches you to build with it responsibly.

**Next:** what a foundation model is and how chat assistants are trained — [foundation models and RLHF](/notes/generative-ai-masters/foundation-models-and-rlhf/).
