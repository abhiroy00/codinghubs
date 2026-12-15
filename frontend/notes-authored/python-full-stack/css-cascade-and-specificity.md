---
title: CSS Cascade and Specificity
description: Understand CSS cascade order, selector specificity, inheritance and layers. Diagnose a stubborn button colour with computed styles and repeatable browser tests.
---
## The idea in one sentence

**The cascade resolves competing declarations using origin, importance, layers, specificity and source order.**

## A practical example

A component stays navy after a later stylesheet tries to make all links blue.

**Study focus** — CSS3 fundamentals: selectors, specificity, cascade

Use a practice page and the browser developer tools.

```css
.course a { color: navy }
a { color: blue }
.course a:hover { color: teal }
```

## How it works

Within the same author layer the class plus type selector outranks the type alone. Hover adds a pseudo-class and changes the result to teal.

### A closer look

Inheritance applies after the cascade determines whether the element itself has a value. A navy parent may pass text colour to a paragraph while a link retains a browser-supplied colour. Inspect the winning declaration on the link. A rule targeting the child directly can win over an inherited value even when the parent's selector looks much more specific.

## Investigate a colour that refuses to change

A course page has a navy enrolment button. A designer changes the last rule in the stylesheet to make it yellow. The page reloads and the button remains navy. Before adding another selector, ask three questions. Does the new declaration apply to this element? Which other declarations compete for the same property? Which rule in the cascade resolves that competition?

The browser resolves the cascade separately for each property on each element. A rule that wins for background-color may lose for padding or may contain no declaration for text colour at all. You can therefore see pieces of several rules combined in one button. Understanding that combination is often more useful than trying to identify a single winning stylesheet.

## Set up a reproducible experiment

Save the following page as cascade.html. All competing author rules are in the same style block. There are no layers, inline styles, active transitions or important declarations in the initial experiment. That makes it possible to concentrate on the selectors first.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Enrolment button colour lab</title>
  <style>
    body { font: 1rem/1.5 system-ui; color: #172033; }
    .panel .action { background-color: #153b73; }
    button.action { background-color: #2563eb; padding: 12px; }
    .action { background-color: #f4c542; color: white; }
    button { border: 0; border-radius: 8px; }
  </style>
</head>
<body>
  <section class="panel">
    <h1>Python weekend batch</h1>
    <button class="action" type="button">View schedule</button>
  </section>
</body>
</html>
```

All four selectors below the body rule match the button. The background comes from the first matching rule. The padding comes from the next one. The text colour comes from the third. The last contributes the border settings. Change the class on the section from panel to card. The most specific original background rule no longer matches and the button becomes blue. Restoring panel brings the navy background back.

## Calculate specificity as a tuple

In an ordinary selector, count ID selectors in the first column. Count class selectors, attribute selectors and most pseudo-classes in the second. Count type selectors and pseudo-elements in the third. Compare the columns from left to right, stopping at the first difference. Descendant spaces and other combinators do not add points.

| Selector | IDs | Classes and similar selectors | Types | Result in the lab |
| --- | --- | --- | --- | --- |
| `button` | 0 | 0 | 1 | Matches the element |
| `.action` | 0 | 1 | 0 | Supplies the text colour |
| `button.action` | 0 | 1 | 1 | Supplies padding |
| `.panel .action` | 0 | 2 | 0 | Wins the background competition |
| `#signup .action` | 1 | 1 | 0 | Does not match the original markup |

Specificity is compared by columns. Treating a class as ten points and an ID as one hundred points creates the misleading impression that a long list of classes can eventually outweigh an ID. In the same applicable cascade context, an ID in the first column wins over any number of class selectors when the other selector has no IDs.

A selector that does not match is irrelevant regardless of its apparent weight. Many debugging sessions end at this first check. A space in `.panel .action` means the action is a descendant. The selector `.panel.action` instead requires one element to have both classes. These two expressions have equal specificity but describe different elements.

## Put specificity inside the wider cascade

A browser starts with declarations relevant to the current element and conditions. A rule inside a media query for a wide screen can be present in the file while contributing nothing to the narrow layout. Origin, importance and cascade layers can decide the result before selector specificity is compared.

For this exercise concentrate on ordinary author declarations. A normal declaration outside a named layer takes precedence over a normal declaration inside a layer. Among ordinary named layers, the declared order determines priority. For important declarations the layer ordering is reversed. User preferences and browser rules also participate in the broader cascade. Active animations and transitions add their own considerations.

```css
@layer defaults, components, overrides;

@layer defaults {
  #demo .action { color: navy; }
}
@layer components {
  .action { color: teal; }
}
@layer overrides {
  button { color: purple; }
}
```

Try this as a separate experiment with a button carrying class action inside a parent with ID demo. Remove any competing unlayered text-colour declarations first. The purple declaration wins because it belongs to the last of these ordinary named layers. Its type selector would lose a pure specificity comparison against the other two. That comparison never becomes necessary here.

Layering is especially helpful when introducing a component library into an existing site. Decide where the library defaults should sit relative to the product's ordinary component rules. Document the order in a central stylesheet. Repeatedly adding IDs to force a local result tends to make the next change more difficult.

## Distinguish inheritance from competition

Colour and many font properties commonly inherit from a parent. Background colour and padding ordinarily do not. Inherited values become relevant when the child has no applicable value of its own or a declaration explicitly requests inheritance. A powerful selector on a parent does not compete directly with a simple selector on its child.

```html
<section id="notice">
  <p>Read the <span>submission date</span> carefully.</p>
</section>
```

```css
#notice { color: navy; padding: 20px; }
span { color: teal; }
```

The paragraph inherits navy. The span has its own teal declaration. The section padding creates space around its contents but does not give each descendant twenty additional pixels of padding. Change the span declaration to `color: inherit` and observe that it now follows its parent. Try changing only the section colour to see which elements follow automatically.

The keywords initial and unset also differ. Initial selects a property's specification-defined initial value. Unset acts like inherit for an inherited property and initial otherwise. When debugging form controls, inspect browser-supplied declarations as well. Controls may have default font rules that explain why surrounding text and button text differ.

## Reduce selector weight deliberately

The functional pseudo-class where, written `:where()`, matches its arguments while contributing zero specificity itself. It is useful for defining defaults that components should override easily. The related `:is()` uses the specificity of its most specific argument. These two expressions can select the same elements while producing different cascade results.

```css
:where(.course, .workshop) a { color: navy; }
.help-link { color: teal; }
```

For an anchor with class help-link inside a course, the first selector contributes only the anchor type. The class selector wins. Replacing where with is gives the first selector an additional class component. It then has more weight than the standalone help-link selector. Predict the result before confirming it in the Styles panel.

## Read the result in DevTools

Return to the first experiment. Select the button in Elements, open Styles and filter the declarations for background-color. A crossed-out declaration normally indicates that another applicable declaration won. An inactive condition, invalid syntax and an overridden declaration are different situations. Inspect the explanation attached to the rule before editing.

```javascript
const button = document.querySelector(".action")
const style = getComputedStyle(button)
console.log(style.backgroundColor)
console.log(style.paddingLeft)
console.log(style.borderTopLeftRadius)
console.log(button.matches(".panel .action"))
console.log(button.matches(".panel.action"))
```

For the original page the background should be expressed as RGB values 21, 59 and 115. Padding is twelve pixels, the corner radius is eight pixels and the final two results are true and false. The computed style reports the resolved outcome, while the Styles panel helps identify which source declaration caused it.

## Repair the original component

Suppose the product needs a yellow variant with readable navy text. Place the following class on the existing button alongside action and put the CSS after the original rules. The selector matches two classes, tying the original two-class background rule. Source order resolves the remaining tie within the same origin, importance and layer.

```css
.action.highlight {
  background-color: #f4c542;
  color: #153b73;
}
.action:focus-visible {
  outline: 3px solid #2563eb;
  outline-offset: 3px;
}
```

Test the ordinary button and the highlighted variant inside and outside the panel. Activate keyboard focus to check the outline. The original class still provides padding and shape. The variant changes only the intended colours. For a reusable system, consider reducing the weight of the base selector through where so a single variant class can override it.

**Interview follow-up. Why can a later rule fail even with an identical selector?** The rule may belong to a less important layer, a media condition that is false or an origin with different priority. Compare source order only after confirming that the declarations are actually tied at the earlier stages.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **CSS Cascade and Specificity** | An override loses despite loading later | Compare cascade layer and selector specificity |
| [Semantic HTML Landmarks](/notes/python-full-stack/semantic-html-landmarks/) | Two navigation landmarks sound identical | Give each a distinct purpose-based accessible name |
| [CSS Box Model](/notes/python-full-stack/css-box-model/) | Adding borders causes overflow | Compute the border box and outside margins separately |

## Interview question

**Does the last rule always win?**

Order decides only after higher-priority comparisons tie.

## Practice exercise

Add an equally specific later selector. Inspect crossed-out declarations and add a matching focus-visible style.

### Check your solution

When selectors have equal priority and specificity the later declaration wins. Keyboard focus must remain visible even when the pointer has never hovered over the link.

## Key takeaways

- Compare cascade layer and selector specificity.
- The cascade resolves competing declarations using origin, importance, layers, specificity and source order.

**Next:** [CSS Box Model](/notes/python-full-stack/css-box-model/).
