# Canvas HTML Editor Allowlist

> **Parent:** [README](../README.md) | **Source:** [Instructure Community: Canvas HTML Editor Allowlist](https://community.instructure.com/en/instructure/kb/articles/387066-canvas-html-editor-allowlist), checked against Instructure's published page on 2026-12-10.
>
> **Related:** [RCE Overview](./RCE-Overview.md), [CSS Inline Strategy](./CSS-Inline-Strategy.md)

> **Status of this page.** This is a transcription of Instructure's documentation. We have **not** live-tested the newly allowed items on a real course. Older or self-hosted Canvas instances may lag behind Instructure's page. **This toolchain's own generated pages still avoid the newly allowed properties** (`box-shadow`, `opacity`, `gap`, `transform`, `transition`, `animation`) **until they are verified on a live course.** The validator no longer flags them, but the generators do not emit them.

---

## Exceptions

- **Pages** remove `object` and `embed`.
- **Calendar event descriptions** remove `object`, `embed`, `param`, and any `iframe` that is not a Canvas media or app launch path starting with a slash.
- **Discussion replies** do not allow `id` except on links used for inline media.
- **Notification emails** keep only basic text formatting.

---

## Allowed HTML Tags

```
a, abbr, acronym, address, area, article, aside, audio, b, bdo, big, blockquote,
br, caption, cite, code, col, colgroup, dd, del, details, dfn, div, dl, dt, em,
embed, figcaption, figure, font, footer, h1, h2, h3, h4, h5, h6, header, hr, i,
iframe, img, ins, kbd, legend, li, map, mark, nav, object, ol, p, param, picture,
pre, q, rp, rt, ruby, samp, section, small, source, span, strike, strong, sub,
summary, sup, table, tbody, td, tfoot, th, thead, time, tr, track, tt, u, ul,
var, video
```

> **Our own convention, not a Canvas rule:** `<h1>` is on Instructure's list, but Canvas renders the page title as H1, so this toolchain never generates `<h1>` (the validator still flags it). Use H2-H6 for content hierarchy.
>
> `<font>` is marked deprecated by Instructure: do not use it in new content.

---

## MathML Tags (Allowed)

```
annotation, annotation-xml, maction, maligngroup, malignmark, math, menclose,
merror, mfenced, mfrac, mglyph, mi, mlabeledtr, mlongdiv, mmultiscripts, mn,
mo, mover, mpadded, mphantom, mprescripts, mroot, mrow, ms, mscarries, mscarry,
msgroup, msline, mspace, msqrt, msrow, mstack, mstyle, msub, msubsup, msup,
mtable, mtd, mtext, mtr, munder, munderover, none, semantics
```

> **`annotation-xml`:** allowed only with non-HTML encodings. If its `encoding` attribute is `text/html` or `application/xhtml+xml`, the element and everything inside it is removed. Other encodings (MathML-Content, MathML-Presentation, `application/x-tex`) are kept.

---

## Allowed Attributes

**On any element:** `style`, `class`, `id`, `title`, `role`, `lang`, `dir`, any `aria-*` attribute, and any `data-*` attribute.

A few `id` values are not allowed because they conflict with names the browser uses internally, for example `id="body"` or `id="length"`.

### Per-element attributes

| Element | Allowed attribute(s) |
|---|---|
| `a` | `href`, `target`, `name`, `rel`, `download` |
| `abbr` | `title` |
| `area` | `alt`, `coords`, `href`, `shape`, `target` |
| `audio` | `name`, `src`, `muted`, `controls`, `allowfullscreen`, `allow`, `poster`, `width`, `height`, `playsinline` |
| `blockquote` | `cite` |
| `col` | `span`, `width` |
| `colgroup` | `span`, `width` |
| `del` | `cite`, `datetime` |
| `embed` | `allowfullscreen`, `height`, `name`, `src`, `type`, `width` |
| `font` | `face`, `color`, `size` (deprecated: do not use in new content) |
| `img` | `align`, `alt`, `height`, `src`, `title`, `usemap`, `width`, `srcset`, `loading`, `decoding` |
| `iframe` | `src`, `width`, `height`, `name`, `align`, `allowfullscreen`, `frameborder`, `scrolling`, `sandbox`, `loading`, `allow`, `webkitallowfullscreen`, `mozallowfullscreen` |
| `ins` | `cite`, `datetime` |
| `map` | `name` |
| `object` | `data`, `height`, `type`, `width` |
| `ol` | `start`, `type`, `reversed` |
| `param` | `name`, `value` |
| `q` | `cite` |
| `source` | `height`, `media`, `sizes`, `src`, `srcset`, `type`, `width` |
| `table` | `summary`, `width`, `border`, `cellpadding`, `cellspacing`, `frame` |
| `tr` | `align`, `valign`, `dir` |
| `track` | `default`, `kind`, `label`, `src`, `srclang` |
| `td` | `abbr`, `axis`, `colspan`, `rowspan`, `width`, `align`, `valign`, `dir` |
| `th` | `abbr`, `colspan`, `rowspan`, `width`, `align`, `valign`, `dir`, `scope` |
| `ul` | `type` |
| `video` | `name`, `src`, `allowfullscreen`, `muted`, `poster`, `width`, `height`, `controls`, `playsinline`, `allow`, `preload`, `loop` |

### `data-*` renames

Six attribute names are renamed when content is saved. The value is kept, but the name changes:

| You write | Canvas saves |
|---|---|
| `data-url` | `data-custom-url` |
| `data-method` | `data-custom-method` |
| `data-remote` | `data-custom-remote` |
| `data-remove` | `data-custom-remove` |
| `data-confirm` | `data-custom-confirm` |
| `data-disable-with` | `data-custom-disable-with` |

### `sandbox` on iframes

Canvas checks each token in a `sandbox` value and removes any it does not recognize. It also removes `allow-top-navigation` and `allow-top-navigation-to-custom-protocols`. These tokens are supported:

`allow-modals`, `allow-orientation-lock`, `allow-pointer-lock`, `allow-popups`, `allow-popups-to-escape-sandbox`, `allow-presentation`, `allow-same-origin`, `allow-scripts`, `allow-storage-access-by-user-activation`, `allow-top-navigation-by-user-activation`, `allow-downloads`, `allow-forms`.

If every token is removed, the attribute stays as `sandbox=""`, the most restrictive setting.

---

## Allowed Protocols

Canvas checks the beginning of every link, image source, and embed source. Allowed:

| Scheme | Example |
|---|---|
| `https:` | `https://www.example.com` |
| `http:` | `http://www.example.com` |
| `ftp:` | `ftp://files.example.com/handout.pdf` |
| `mailto:` | `mailto:teacher@example.com` |
| `tel:` | `tel:+15551234567` |

**Links that open in a new tab:** if you write `target="_blank"`, Canvas adds `rel="noopener"` when the content is saved.

---

## Allowed Style Properties (Inline `style` Attribute)

These rules apply to the `style` attribute on an element. Longhand properties are supported wherever the shorthand is listed. For example, `border` includes `border-color`, `border-width`, and `border-top-style`; `font` includes `font-size` and `font-weight`; `background` includes `background-image` and `background-size`.

| Category | Properties |
|---|---|
| Layout | `clear`, `display`, `float`, `overflow`, `overflow-x`, `overflow-y`, `position`, `visibility`, `z-index`, `zoom` |
| Offsets | `bottom`, `left`, `right`, `top` |
| Size | `aspect-ratio`, `box-sizing`, `height`, `max-height`, `max-width`, `min-height`, `min-width`, `object-fit`, `object-position`, `resize`, `width` |
| Spacing | `column-gap`, `gap`, `margin`, `padding`, `row-gap` |
| Text | `color`, `direction`, `font`, `font-feature-settings`, `font-kerning`, `font-optical-sizing`, `font-variant-caps`, `font-variant-ligatures`, `font-variant-numeric`, `letter-spacing`, `line-height`, `text-align`, `text-align-last`, `text-decoration`, `text-indent`, `text-shadow`, `text-transform`, `text-underline-offset`, `unicode-bidi`, `vertical-align`, `word-spacing` |
| Text flow | `hyphens`, `line-break`, `overflow-wrap`, `tab-size`, `text-combine-upright`, `text-orientation`, `text-overflow`, `white-space`, `word-break`, `word-wrap`, `writing-mode` |
| Borders and background | `background`, `border`, `border-collapse`, `border-radius`, `border-spacing`, `box-shadow`, `outline`, `outline-offset` |
| Lists and tables | `caption-side`, `empty-cells`, `list-style`, `table-layout` |
| Flexbox and grid | `align-content`, `align-items`, `align-self`, `flex`, `grid`, `justify-content`, `justify-items`, `justify-self`, `order`, `place-content`, `place-items`, `place-self` |
| Multi-column | `column-count`, `column-fill`, `column-rule`, `column-span`, `column-width`, `columns` |
| Motion | `animation`, `transform`, `transition` |
| Printing | `break-after`, `break-before`, `break-inside`, `page-break-after`, `page-break-before`, `page-break-inside` |
| Generated content | `content`, `counter-increment`, `counter-reset`, `quotes` |
| Interaction | `accent-color`, `appearance`, `caret-color`, `cursor`, `opacity`, `pointer-events`, `user-select` |

### The `position` property

`position` is allowed only with the values `static`, `relative`, and `absolute`, and the CSS keyword resets (`initial`, `inherit`, `unset`, `revert`, `revert-layer`). **`fixed` and `sticky` are removed for security reasons**, because they allow content to overlay the Canvas interface. The validator flags both.

### Not on the list

`filter` (and `backdrop-filter`) does not appear in any category, so treat it as stripped. The validator still flags `filter`. `<style>` blocks and `<script>` tags are also still not supported.

### What this toolchain still avoids

Allowed by Instructure does not mean verified by us. Until checked on a live course, generated output avoids `box-shadow`, `opacity`, `gap`/`row-gap`/`column-gap`, `transform`, `transition`, and `animation`, and uses the older workarounds (borders, `rgba()` colors, margins). See [CSS Inline Strategy](./CSS-Inline-Strategy.md).

---

## Canvas Built-In CSS Classes (No Admin Required)

Beyond the allowlist, Canvas ships with its own internal stylesheet that exposes **reusable utility classes** you can reference in `class=""` attributes. These are NOT documented in the official allowlist but are widely used by the Canvas design community.

**Key classes:**

| Class | Effect |
|---|---|
| `border` | Applies a border |
| `border-trbl` | Border on all four sides |
| `border-round` | Rounds border corners |
| `content-box` | Wrapper for the responsive grid system |
| `grid-row` | Row container for grid columns |
| `col-xs-12` | Full width on all screens |
| `col-md-6` | Half width on medium+ screens |
| `col-md-4` | One-third width on medium+ screens |
| `col-md-3` | One-quarter width on medium+ screens |
| `ic-Table` | Canvas-styled table |
| `ic-Table--hover-row` | Table with hover highlight on rows |
| `ic-Table--striped` | Alternating row colors |

**Quick example — responsive 2-column layout:**
```html
<div class="content-box">
  <div class="grid-row">
    <div class="col-xs-12 col-md-6">Left column (full width on mobile)</div>
    <div class="col-xs-12 col-md-6">Right column</div>
  </div>
</div>
```

> Full documentation: [Canvas Built In CSS Classes](./Canvas-Built-In-CSS-Classes.md)

---

## See Also

- [CSS Inline Strategy](./CSS-Inline-Strategy.md) — How to write reliable inline CSS
- [Canvas Built In CSS Classes](./Canvas-Built-In-CSS-Classes.md) — Full reference for Canvas's built-in utility classes
- [RCE Limitations And Workarounds](./RCE-Limitations-and-Workarounds.md) — When allowlist isn't enough
- [Component Library](../03-design-systems/Component-Library.md) — Ready-to-use components built within these constraints
