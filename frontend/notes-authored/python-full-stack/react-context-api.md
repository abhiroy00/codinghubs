---
title: React Context API
description: Context makes a shared value available to descendants through the nearest matching provider. A nested reading toolbar needs the selected language without passing it through every layout component.
---
## The idea in one sentence

**Context makes a shared value available to descendants through the nearest matching provider.**

## A practical example

A nested reading toolbar needs the selected language without passing it through every layout component.

**Study focus** — Context API for global state

Assume a React project with the named components and hooks imported.

```jsx
const Locale = createContext("en")
function Help() {
 const lang = useContext(Locale)
 return <span>{lang === "hi" ? "Madad" : "Help"}</span>
}
<Locale.Provider value="hi"><Help /></Locale.Provider>
```

## How it works

The toolbar displays Madad. A sibling outside the provider receives the default en. The default only applies when there is no matching provider.

### A closer look

A provider only affects descendants. A component calling useContext before returning its own provider still reads the value above it. Separate the consumer into a child if it should see the new value. When locale changes often but permissions rarely change, independent contexts can prevent unrelated data from being recomputed together.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **React Context API** | The wrong language appears | Locate the nearest provider above the consumer |
| [Controlled and Uncontrolled Forms](/notes/python-full-stack/controlled-and-uncontrolled-forms/) | A text field cannot change | Update its controlled value during onChange |
| [React Router v6 Navigation](/notes/python-full-stack/react-router-v6-navigation/) | Deep links fail on reload | Configure client route fallback at the serving host |

## Interview question

**Why can a provider cause extra renders?**

A newly allocated object changes identity even when its fields appear equal.

## Practice exercise

Nest an English provider inside a Hindi section. Predict the result at three different tree depths.

### Check your solution

A consumer outside both providers receives English. Within the Hindi provider it receives Hindi. The innermost English provider overrides that value only for its descendants.

## Key takeaways

- Locate the nearest provider above the consumer.
- Context makes a shared value available to descendants through the nearest matching provider.

## Module revision

From [React Fetch and Axios](/notes/python-full-stack/react-fetch-and-axios/)

**How are HTTP errors different?**

Fetch resolves on HTTP error responses. Axios normally rejects statuses outside its configured success range.

**Next:** [React Router v6 Navigation](/notes/python-full-stack/react-router-v6-navigation/).
