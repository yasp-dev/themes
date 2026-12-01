# yasp themes: specification

Status: draft 1, 2026-11-30. Applies to theme engine version 1.

This document defines what a yasp theme is, what it may change, how it is checked, and how it
gets from this repository onto someone's status page. It is written for two groups: people who
make themes, and the people who maintain yasp and this repository.

## Contents

1. [Goals and non-goals](#1-goals-and-non-goals)
2. [What a theme is](#2-what-a-theme-is)
3. [The manifest: `theme.toml`](#3-the-manifest-themetoml)
4. [Design tokens](#4-design-tokens)
5. [Layout options](#5-layout-options)
6. [The stylesheet: `theme.css`](#6-the-stylesheet-themecss)
7. [Fonts and images](#7-fonts-and-images)
8. [Accessibility rules](#8-accessibility-rules)
9. [The validator](#9-the-validator)
10. [How yasp applies a theme](#10-how-yasp-applies-a-theme)
11. [This repository](#11-this-repository)
12. [Publishing, signing and installing](#12-publishing-signing-and-installing)
13. [Versioning the engine](#13-versioning-the-engine)
14. [Threat model](#14-threat-model)
15. [Rollout plan](#15-rollout-plan)
16. [Open decisions](#16-open-decisions)

---

## 1. Goals and non-goals

**Goals**

- Anyone can make a theme that changes how a status page looks and how it is laid out, without
  touching yasp's code.
- A theme cannot harm the people who visit the page or the people who run it, even if its
  author meant to.
- A theme cannot hide or misstate the status of a service. During an outage the page must still
  say so, clearly.
- Themes keep working when yasp's HTML changes, because they target a published contract, not
  yasp's internal class names.
- Status pages keep working offline and during outages. No theme is ever loaded from another
  server when a visitor opens the page.

**Non-goals**

- **No scripts.** A theme contains no JavaScript, in any form.
- **No HTML templates.** A theme cannot add, remove or rewrite markup. It chooses from layout
  options yasp provides (section 5).
- **No live updates.** yasp never changes the theme on a page without an admin's action. The one
  exception is a security revocation (section 12.6).
- **No dashboard themes.** Themes apply to public status pages only. The admin dashboard keeps
  yasp's own design, with its light and dark modes.

## 2. What a theme is

A theme is a folder:

```
themes/aurora/
  theme.toml          required: name, version, tokens, layout, fonts
  theme.css           optional: extra styling, limited by section 6
  assets/             optional: fonts and images, limited by section 7
    inter-600.woff2
    grain.webp
  LICENSE             required if the licence needs its text shipped (most do)
  README.md           optional: notes for users, shown in the gallery
```

- `id` is the folder name: lowercase letters, digits and hyphens, 3 to 32 characters, starting
  with a letter. It is unique across the repository and never reused, even after a theme is
  removed.
- Most themes need only `theme.toml`. Tokens and layout options cover most designs. `theme.css`
  exists for the rest.

A built theme, ready to install, is a `.tar.gz` of the folder after the validator has rewritten
it (section 9). The archive name is `<id>-<version>.tar.gz`.

## 3. The manifest: `theme.toml`

```toml
engine = "1.0"              # the lowest engine version this theme needs
name = "Aurora"
version = "1.2.0"           # semver; every change to the theme bumps it
description = "Soft gradients and rounded cards."
authors = ["Jane Doe <https://github.com/janedoe>"]
licence = "MIT"             # SPDX expression; see 11.4
modes = ["light", "dark"]   # which colour modes the theme supports; both is strongly preferred
tags = ["rounded", "colourful"]

[layout]
width = "default"
header = "bar"
banner = "card"
sections = ["maintenance", "components", "metrics", "recent"]
components = "rows"
legend = "bottom"
footer = "row"

[fonts]
# family name -> font files in assets/. Weights 100-900, style normal or italic.
"Inter" = [
  { file = "assets/inter-400.woff2", weight = 400 },
  { file = "assets/inter-600.woff2", weight = 600 },
]

[tokens]
font-display = "Inter"
font-body = "Inter"
font-label = "Inter"
font-numeric = "system-mono"
paper = "#F7F6FB"
surface = "#FFFFFF"
ink = "#16141F"
# ...see section 4

[tokens.dark]
paper = "#0F0E14"
surface = "#1A1822"
ink = "#F1EFF7"
```

Rules:

- Unknown keys are an error, not a warning, so typos are caught.
- `[tokens]` applies to both modes. `[tokens.dark]` overrides individual tokens in dark mode.
  A theme that lists only `"light"` in `modes` forces light mode on the page and hides the
  visitor's mode switch. The same goes for dark.
- Every token the theme leaves out takes the engine default (the yasp default theme's value).
- `description` is at most 140 characters. `name` is at most 32.
- `[vars]` and `[vars.dark]` hold the theme's own CSS variables (for example
  `glow = "rgba(70,40,140,.14)"`), which `theme.css` reads with `var(--glow)`. Names are lowercase
  letters, digits and hyphens and may not start with `y-`. Values go through the same checks as
  values in `theme.css`.
- Everything that differs between light and dark mode lives here, in `[tokens.dark]` and
  `[vars.dark]`. `theme.css` has no light/dark logic of its own, so a page always matches the
  mode the visitor picked, whether that came from their system setting or the page's switch.

## 4. Design tokens

Tokens are named values that yasp's own stylesheet is built on. Changing a token changes every
place that uses it. yasp exposes each token to CSS as a custom property with a `--y-` prefix,
for example `--y-paper`. Tokens are the stable, preferred way to style a theme.

### 4.1 Colour

| Token | Used for |
|---|---|
| `paper` | Page background |
| `surface` | Cards, panels, the header and the footer |
| `surface-sunk` | Insets: group bodies, input fields, table stripes |
| `ink` | Main text, borders, icons |
| `ink-muted` | Secondary text: descriptions, timestamps, axis labels |
| `line` | Thin dividers, where `ink` would be too heavy |
| `accent` | Links on hover, the subscribe button, focus rings |
| `on-accent` | Text on `accent` |
| `status-operational` | Operational: badges, bars, the banner |
| `status-degraded` | Degraded performance |
| `status-partial` | Partial outage. The engine draws its hatching (see 4.5) |
| `status-major` | Major outage |
| `status-maintenance` | Maintenance |
| `status-none` | No data |
| `on-status` | Text and icons on any status colour |
| `shadow-colour` | Colour used in the shadow tokens |

Values may be hex (`#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`), `rgb()`, `hsl()`, `oklch()`,
`transparent`, `white` or `black`. (`color-mix()` may come in a later engine version; colour
tokens need literal values so the validator can measure contrast.)

### 4.2 Type

| Token | Used for | Value |
|---|---|---|
| `font-display` | The banner, page titles, section titles | A family from `[fonts]`, or a system keyword |
| `font-body` | Body text, component names, incident text | as above |
| `font-label` | Navigation, badges, the legend, axis labels, the footer | as above |
| `font-numeric` | Uptime figures, response times, timestamps | as above |
| `font-code` | Code in incident updates | as above |
| `text-size` | Base text size | `14px` to `20px`; default `16px` |
| `label-case` | Letter case of labels and badges | `none` or `uppercase` |
| `label-tracking` | Letter spacing of labels | `0` to `0.12em` |

A font value is a comma-separated list of families, like CSS `font-family`. Each family is one
declared in `[fonts]`, one yasp ships (`Chakra Petch`, `IBM Plex Sans`, `IBM Plex Mono`), a
generic family (`sans-serif`, `system-ui`, `ui-monospace`…), or a font installed on the
visitor's device, which is used if present and never downloaded.

The whole value may instead be a system keyword: `system-sans`, `system-serif`, `system-mono` or
`system-rounded`. Each maps to a font stack chosen by the engine.

One rule applies across the type tokens. A theme may use **at most three families**, counting
system keywords, and `font-label` must equal `font-body` or `font-display`. This rule exists
because the most common complaint about the original default theme was that its header, its
labels and its footer each used a different face.

### 4.3 Shape and depth

| Token | Used for | Value |
|---|---|---|
| `radius` | Cards, panels, the banner | `0` to `32px` |
| `radius-small` | Badges, buttons, inputs, bars | `0` to `999px` |
| `border-width` | Card and panel borders | `0` to `4px` |
| `border-width-strong` | Header and footer rules, the banner border | `0` to `8px` |
| `shadow` | Cards and panels | A `box-shadow` list using lengths and `shadow-colour` only, at most 4 layers |
| `shadow-small` | Badges and buttons | as above |
| `shadow-large` | The banner, the hovered card | as above |

### 4.4 Space and density

| Token | Used for | Value |
|---|---|---|
| `density` | Padding and gaps everywhere | `compact`, `default` or `roomy` |
| `bar-height` | Height of the 90-day uptime bars | `24px` to `72px` |
| `bar-gap` | Gap between daily bars | `0` to `4px` |
| `bar-radius` | Corners of each daily bar | `0` to `4px` |

### 4.5 Engine variables

Besides the tokens, `theme.css` and `[vars]` may read three variables the engine sets, but not
set them:

| Variable | Holds |
|---|---|
| `--brand` | The page's brand colour, when the admin has set one |
| `--pfill` | The partial-outage hatching, as a background image |
| `--y-status-colour` | On a status badge, the colour of the status it shows |

### 4.6 What the engine always draws

Some marks carry meaning, so the engine draws them and themes may recolour them but not remove
them:

- The **status square** before each status word. Status is never shown by colour alone.
- The **hatching** on partial outages, drawn in `on-status` over `status-partial`. Hatching is
  drawn only on the square, on bars and on the banner's marker, **never behind text**.
- The **focus ring** on links, buttons and inputs.

## 5. Layout options

A theme picks one value for each option. yasp implements every value in its own templates and
tests them. Themes cannot add options. New options come in engine releases (section 13).

| Option | Values | Default | What changes |
|---|---|---|---|
| `width` | `narrow` (44rem), `default` (the theme's own column; 60rem in the default theme), `wide` (72rem) | `default` | Maximum width of the content column, through the engine variable `--y-col` |
| `header` | `bar`: logo left, links right · `centered`: logo centred, links below it · `minimal`: logo only; the links, "Get updates" and the light/dark switch move to the footer | `bar` | The page header |
| `banner` | `block`: a full-width colour band · `card`: a card in the content column, using the `border-width`, `radius` and `shadow` tokens · `strip`: a slim band with the status and its details on one line | `block` | The overall status banner |
| `sections` | Any order of `maintenance`, `components`, `metrics`, `recent` | that order | Order of the sections under the banner |
| `components` | `rows`: one per line · `grid`: two columns of cards from 720px wide, each with its badge under the name and the last 30 days of bars (as on phones) · `compact`: no descriptions, shorter bars, tighter spacing | `rows` | Component list |
| `legend` | `top` (above the components), `bottom` | `bottom` | The bar colour key |
| `footer` | `row`, `centered`, `stacked` | `row` | The page footer |

What a theme can never change, whatever it picks:

- The banner always comes first, and **active incidents always come directly after it**.
  `sections` cannot include or move them.
- Nothing the page's admin has turned on can be turned off by a theme, and nothing they have
  turned off can be turned on. That covers metrics, subscriptions, feeds and private
  components.
- The admin's own settings win over the theme: logo, brand colour, header and footer HTML, and
  custom CSS.

yasp exposes the chosen values to CSS as attributes on the root element (`data-y-width`,
`data-y-header`, `data-y-banner`, `data-y-components`, `data-y-legend`, `data-y-footer`), so
`theme.css` can refine a layout, for example `:root[data-y-banner=card] .y-banner`.

The engine's own layout rules match the option inside `:where()`, so they weigh no more than the
part they style. A theme's rules for the same part come later and win.

## 6. The stylesheet: `theme.css`

`theme.css` is for what tokens and layout options can't express: textures, gradients, unusual
borders, typographic details. It is parsed and rebuilt by the validator. Anything outside these
rules is an error and the theme is rejected. The validator never quietly drops a rule.

### 6.1 Selectors

- Every selector must be anchored on a **part** (6.2) or on `:root`, anywhere in the selector,
  including inside `:is()` and `:where()`.
  - `.y-card .y-incident-title`, `.y-footer a` and `.y-meta > * + *` are fine.
  - `a`, `div > span` and `*` on their own are not.
  - Inside a part, plain element selectors are fine: `.y-incident-body p`.
  - To style an element wherever it appears on the page without raising specificity, anchor it
    with `:where()`: `:where(.y-page) h2`.
- ID selectors are not allowed.
- Attribute selectors may test only these attributes:
  - the engine's own: `data-y-*`, `data-status`, `data-impact`, `data-variant`;
  - plus `open`, `aria-current`, `aria-expanded`, `dir`, `lang` and `type`.
  - Selectors on `value`, `href`, `src`, `name` or any other attribute are rejected, so a theme
    can't react to what a visitor types or to where links go.
- Allowed pseudo-classes:
  - `:hover`, `:focus`, `:focus-visible`, `:focus-within`, `:active`;
  - `:first-child`, `:last-child`, `:only-child`, `:first-of-type`, `:last-of-type`,
    `:nth-child()`, `:nth-last-child()`, `:nth-of-type()`, `:nth-last-of-type()` (an+b only);
  - `:not()`, `:is()`, `:where()`;
  - `:empty`, `:open`, `:checked`, `:disabled`, `:root`;
  - `:has()` only when every selector inside it is itself allowed.
- Allowed pseudo-elements: `::before`, `::after`, `::marker`, `::placeholder`, `::selection`,
  `::-webkit-details-marker`.

### 6.2 Parts

Parts are stable class names yasp guarantees in its markup. Their names and nesting are the
contract. yasp's other classes may change in any release.

| Part | Element |
|---|---|
| `y-page` | The `<body>` |
| `y-wrap` | The content column inside the header, banner, main area and footer |
| `y-header`, `y-brand`, `y-nav`, `y-mode-switch`, `y-subscribe` | Header, logo with page name, links, light/dark switch, the "Get updates" link |
| `y-hero` | The banner and the page description together |
| `y-banner`, `y-banner-title` | Overall status banner and its headline. Carries `data-status` |
| `y-meta` | A "checked · 3 components · 99.98%" line, in the banner and on incident pages |
| `y-description` | The page description under the banner |
| `y-section`, `y-section-title` | Each section and its heading |
| `y-page-title` | The heading of an inner page (history, an incident, a day) |
| `y-cards`, `y-card` | A list of cards, and one card: an incident, a maintenance, a metric or a postmortem |
| `y-incident`, `y-incident-head`, `y-incident-title`, `y-incident-affects`, `y-incident-body` | An incident or maintenance card and its pieces. Carries `data-impact` |
| `y-when` | The status and time beside an incident, update or day |
| `y-updates`, `y-update` | The updates on an incident page, and one update |
| `y-badge` | Any badge. Status badges are also `y-status` (with `data-status`); incident badges are also `y-impact` (with `data-impact`) |
| `y-group`, `y-group-head`, `y-group-body` | A collapsible component group, its `<summary>` and its list |
| `y-components`, `y-component`, `y-component-text`, `y-component-name`, `y-component-description` | The component list, one component, its name and description together, then each alone |
| `y-bars`, `y-bar`, `y-tooltip` | The 90-day bars, one day (with `data-status`), its hover card |
| `y-axis`, `y-axis-90`, `y-axis-30`, `y-uptime` | The axis under the bars, its "90 days ago" and "30 days ago" labels (one shows, by width), the uptime figure |
| `y-regions`, `y-latency` | Per-region status, the 24 h response chart |
| `y-legend` | The bar colour key |
| `y-metrics`, `y-metric` | The metrics grid and one chart |
| `y-footer` | The page footer |
| `y-panel`, `y-options`, `y-option`, `y-input`, `y-button`, `y-notice`, `y-signin-note` | On the subscribe and sign-in pages: a form panel, a list of choices, one choice, a field, a button (with `data-variant`), a notice, and the "some components need sign-in" note |
| `y-custom-header`, `y-custom-footer` | The admin's own header and footer HTML (read-only: see 6.4) |

State is exposed as attributes, never as class names:

- `data-status`: `operational`, `degraded`, `partial`, `major`, `maintenance`, `none`.
- `data-impact`: `none`, `minor`, `major`, `critical`, `maintenance`.
- `data-variant` on buttons: `secondary` or `danger`; absent for the main button.
- `open` on groups.

### 6.3 At-rules

- **Allowed:**
  - `@media`, limited to `width`, `height` (and their `min-`/`max-` forms, or ranges like
    `(width >= 40rem)`), `orientation`, `aspect-ratio`, `hover`, `any-hover`, `pointer`,
    `any-pointer`, `prefers-reduced-motion`, `prefers-contrast`, and the `screen` and `print`
    types. Not `prefers-color-scheme`: light and dark values go in `theme.toml` (section 3);
  - `@supports`;
  - `@container`;
  - `@keyframes`.
- **Not allowed:**
  - `@import`, `@namespace`, `@layer`, `@property`, `@page`;
  - `@font-face`, because the engine writes the font declarations from `[fonts]` (section 7).

### 6.4 Properties and values

- **Properties.** Only standard properties on the validator's allowed list are accepted. The
  list covers colour, background, border, outline, shadow, typography, spacing, sizing, flex,
  grid, transform, transition, animation, filter, opacity, mask and clip-path, but not every
  property in those groups. Vendor-prefixed properties are rejected, apart from a short list of
  harmless ones (`-webkit-font-smoothing`, `-webkit-backdrop-filter`,
  `-webkit-text-stroke`). Legacy script hooks (`behavior`, `-moz-binding`, `expression()`) are
  rejected by name.
- **`url()`.** Must point at a file in the theme's own `assets/` folder, as a relative path. The
  validator rewrites it to the installed address. Remote URLs, `data:` URLs and paths outside
  `assets/` are rejected.
- **`content`.** May be `none`, `""`, a counter, or a string of at most 3 characters that
  contains no letters or digits (`"→"`, `"·"`, `"/"`). A theme cannot write words onto the page.
- **`position: fixed`** is not allowed. **`position: sticky`** is allowed only on `y-header`,
  `y-section-title` and `y-group-head`.
- **Hiding.** `display: none`, `visibility: hidden`, `opacity` under `0.6`, `font-size` under
  `10px`, `clip-path` and `transform: scale()` under `0.5` are rejected:
  - on anything inside `y-banner`, `y-incident` or `y-update`;
  - on these parts themselves: `y-banner-title`, `y-meta`, `y-cards`, `y-card`,
    `y-incident-head`, `y-incident-title`, `y-incident-affects`, `y-incident-body`, `y-when`,
    `y-updates`, `y-badge`, `y-status`, `y-impact`, `y-components`, `y-component`,
    `y-component-text`, `y-component-name`, `y-section`, `y-section-title`, `y-group`,
    `y-group-body`, `y-nav`.

  Pseudo-elements (`::before`, `::after`) are decoration and exempt. So is a `clip-path`
  `polygon()` that only trims corners: every coordinate is `0`, `100%`, up to `32px`, or
  `calc(100% - ` up to `32px)`.

  Static checks can't catch every way to hide something (white text on white, say). The
  repository's rendering checks (11.3) cover the rest before a theme is published.
- **The admin's own content.** `y-custom-header` and `y-custom-footer` may be given a font,
  colour and spacing only. A theme cannot hide or restyle what the page owner wrote.
- **Animation.** Allowed, but the engine disables all theme animation and transition under
  `prefers-reduced-motion: reduce`, and no animation may run longer than 1 second per cycle or
  loop on a protected part.
- **`!important`.** Not allowed. The theme loads after the engine's stylesheet (section 10), so
  it already wins ties.
- **Variables.** `theme.css` may read tokens (`--y-…`), the theme's own `[vars]` and the engine
  variables in 4.5, and nothing else, so a typo is an error rather than a silent fallback. It may
  also set one of its own `[vars]` on any element, for example a per-status colour on the banner;
  the variable must be declared in `theme.toml` first. Tokens are set only in `[tokens]`.

### 6.5 Size

`theme.css` is at most 48 KB after the validator's rewrite.

## 7. Fonts and images

**Fonts**

- WOFF2 only, at most 300 KB per file and 8 files per theme.
- Each font's structure is checked by the validator: the header, every table entry (only
  standard font tables are allowed, and no collections, metadata or private data), and the
  compressed font data, which is decompressed in full and must be exactly the length the table
  directory says. Browsers then run every web font through their own sanitiser (OTS) before
  using it.
- The font's own licence must allow embedding and redistribution: SIL OFL 1.1, Apache-2.0 or
  similar. The font's licence text goes in `LICENSE` or `assets/<family>-LICENSE.txt`.
- Families are declared in `[fonts]`. The engine generates the `@font-face` rules, always with
  `font-display: swap`, and preloads at most two files.

**Images**

- PNG or WebP, not animated. At most 400 KB per file and 4096 px on the longest side.
- Every image is decoded and encoded again by the validator, as lossless PNG or WebP. That
  strips metadata and anything hidden in the file. An image that fails to decode is rejected.
- SVG and AVIF may be added in a later engine version. Doing them safely needs an SVG rewriter
  and an AVIF decoder, and engine 1.0 keeps its dependencies small.

**Whole theme**

All assets together are at most 2 MB.

## 8. Accessibility rules

These are checked by the validator from the tokens, so they're enforced even on themes installed
from a file:

- `ink` on `paper`, `surface` and `surface-sunk`: contrast at least 4.5:1, in every mode the
  theme supports.
- `ink-muted` on the same three surfaces: at least 4.5:1. It is used for small text.
- `on-status` on `status-operational`, `status-degraded`, `status-major` and
  `status-maintenance`: at least 4.5:1. That is how badges and the banner stay readable.
- `ink` on `status-none`: at least 4.5:1 (no-data badges use ink).
- Semi-transparent colours are measured over what's under them: surfaces over `paper`, `paper`
  over white.
- `on-accent` on `accent`: at least 4.5:1.
- `status-operational`, `status-degraded`, `status-major`, `status-maintenance` and
  `status-none` must be told apart. Each pair differs by at least 15 in OKLCH lightness × 100,
  or by at least 0.08 in chroma (vividness), or by at least 60° of hue, or one is grey and the
  other isn't. `status-partial` may equal `status-major`: the hatching tells them apart. The
  engine's status squares and hatching remain as a second cue.
- `theme.css` may not set `outline: none` or `outline: 0` on `:focus-visible` unless the same
  rule sets a visible `box-shadow` or `border` instead.

The rendering checks in this repository (11.3) add a contrast check on the actual pixels of
every text element on the sample pages.

## 9. The validator

The validator is a Rust crate, `yasp-theme`, that lives in the yasp repository. It is the only
implementation of this spec. It ships in three forms:

- **In yasp**, so every install validates every theme itself, whatever its source.
- **As a command-line tool**, released alongside yasp:
  - `yasp-theme check <dir>`: run every check in this spec and print each problem with its file,
    line and the rule it breaks.
  - `yasp-theme build <dir> --out <dir>`: check, then write the rewritten stylesheet and the
    renamed assets. (The installable archive arrives with installing, rollout step 5.)
  - `yasp-theme new <id>`: start a theme from a template.
  - `yasp-theme preview <dir>`: serve the sample pages (11.3) with the theme applied, reloading
    on save. (Not built yet. Until then, `yasp theme-fixtures` makes the sample pages in a
    running yasp; see CONTRIBUTING.md.)
- **In this repository's CI**, built from the yasp commit named in `.github/yasp-commit`. Once a
  yasp release ships `yasp-theme`, CI will use that release's binary, verified by checksum.

How it checks:

1. It parses `theme.toml` against the schema in section 3. Unknown keys are errors.
2. It checks token values against their types and ranges, then the accessibility rules.
3. It parses `theme.css` with a standards-compliant CSS parser (`cssparser`, the one Firefox
   uses) and walks every rule. Each selector, at-rule, property and value is checked against section 6. Anything not
   allowed is an error.
4. It writes `theme.css` back out from the parsed tree, minified. A theme is never served as its
   author wrote it, only as the validator wrote it. Comments, escapes, odd encodings and parser
   tricks don't survive.
5. It checks and re-encodes every asset (section 7), and renames each file to its name plus the
   start of its SHA-256 hash.
6. It writes the token and variable blocks from `theme.toml`, then the `@font-face` rules, then
   the rewritten `theme.css`, as one stylesheet.

Every error message names the rule it breaks, with a link to the matching section of this spec.

## 10. How yasp applies a theme

**Stylesheet order**

On a status page, yasp loads stylesheets in this order. Later layers win:

1. The engine's base stylesheet, with its token defaults.
2. The theme: its token and variable blocks, its `@font-face` rules, then its `theme.css`.
3. The page's brand colour.
4. The page's custom CSS from its settings.

No CSS layers are used: the theme wins over the engine because it comes later, and the page's
own CSS wins over the theme the same way.

**Serving**

The theme is served from yasp's own server as a separate file, at
`/themes/<id>/<version>/<hash>.css`, with its assets beside it. The files are immutable and
cached for a year. Nothing is fetched from anywhere else when a visitor loads a page.

**Security headers**

Themes never widen the Content Security Policy. A themed page's policy stays:

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none';
form-action 'self'; frame-ancestors 'self'
```

So even a theme that slipped past every check could not load anything from, or send anything
to, another server. Once the inline brand colour and the bars' inline fills have moved into
classes, `'unsafe-inline'` can be dropped from `style-src`. That is tracked separately.

**Storage**

Installed themes are stored in the database (table `themes`):

| Column | Holds |
|---|---|
| `id`, `version` | Identity |
| `source` | `builtin`, `gallery` or `file` |
| `sha256` | Hash of the archive |
| `manifest` | Parsed `theme.toml` |
| `files` | The built files |
| `installed_by`, `installed_at` | Audit |
| `revoked` | Revocation reason, if any |

A page refers to a theme by `id`. Several installed versions of one theme are not kept; updating
replaces it, and the previous version is kept until the update has been applied.

**Built-in themes**

yasp ships with the themes from this repository that are marked `builtin = true` in
`catalogue.toml`. They are compiled into the binary at a pinned commit and validated during
yasp's build, so a status page never depends on the network to look right.

In the yasp repository, `themes/` holds the copy (`cargo xtask sync-themes <checkout>` makes
it, and `themes/SOURCE` records the commit it came from). yasp's build scripts generate the list
of valid themes and the dashboard's theme picker from `catalogue.toml`, and run every listed
theme through the validator; the build fails if one breaks this specification.

## 11. This repository

### 11.1 Layout

```
SPEC.md               this document
CONTRIBUTING.md       how to make and submit a theme
catalogue.toml        which themes are built in, featured or revoked
themes/<id>/          one folder per theme
fixtures/             sample pages used for previews and rendering checks (one TOML file each)
.github/              CI, templates, CODEOWNERS
```

### 11.2 Submitting a theme

1. Run `yasp-theme new <id>`, design it against the sample pages, and run
   `yasp-theme check` until it is clean.
2. Open a pull request that adds or changes exactly one theme folder.
3. CI runs the checks below and comments with the screenshots.
4. A maintainer reviews it. Every merge needs a maintainer's approval (CODEOWNERS), and a theme
   author can't approve their own theme.
5. Changes to an existing theme must bump its `version`. CI enforces this.

### 11.3 CI checks on every pull request

- `yasp-theme check` on every theme, and that every theme in `catalogue.toml` exists.
- A pull request changes one theme, unless a maintainer adds the `several-themes` label.
- **Rendering checks.** Every theme is rendered by headless Chromium and Firefox against each
  sample page in `fixtures/`, in each mode it supports, at 1280 px and 390 px wide. The sample
  pages are:
  - all operational;
  - degraded;
  - major outage with an active incident;
  - partial outage;
  - scheduled and in-progress maintenance;
  - 40 components in groups;
  - long names in German;
  - a Japanese page (yasp has no right-to-left languages yet; an Arabic page joins the
    samples when it does);
  - the subscribe page, and the history and incident pages of the major outage.

  `yasp theme-fixtures` turns the files in `fixtures/` into pages. For each one, CI checks that:
  - every protected part is visible, inside the viewport width and not covered (tooltips and the
    contents of collapsed groups are hidden by design and skipped);
  - nothing overflows horizontally;
  - the page makes no network request outside yasp and breaks no Content Security Policy rule;
  - every text element meets the contrast rule in section 8, measured on the rendered pixels.
    (Not built yet; the validator's contrast check on the tokens applies meanwhile.)

  A theme with files in `assets/` isn't rendered yet: yasp can't compile one in until installing
  arrives (rollout step 5). The other checks still apply.
- **Screenshots.** CI posts the screenshots to the pull request, in one comment it updates on
  each push. For a change to an existing theme, it also posts a before/after comparison. The
  rendering job has read-only access; a separate workflow on `main` publishes the images to the
  `previews` branch and writes the comment, treating the run's output as data.
- **Size and naming.** It checks the file size limits and that the `id` is new.

### 11.4 Rules for themes

- Theme code: MIT, Apache-2.0, BSD or CC0. Fonts: SIL OFL 1.1 or Apache-2.0. Images: CC0, CC BY
  or the author's own work under the theme's licence. Attribution goes in `LICENSE`.
- Themes must not copy or imitate another product's or company's brand: its name, logo, colours
  presented as theirs, or its look in a way meant to pass as theirs. A theme called "Statuspage
  style" or using a company's logo will be declined.
- No content beyond decoration: no text, slogans or images of people.
- Maintainers may decline a theme for quality or for being too close to an existing one.

## 12. Publishing, signing and installing

### 12.1 Releases

A release is cut from `main` by a maintainer, never on merge alone. The release workflow:

1. Builds every theme with the pinned `yasp-theme` and produces the archives and preview images.
2. Writes `index.json` (12.2).
3. Signs `index.json` with the repository's signing key, producing `index.json.minisig`. The
   key is held in a GitHub deployment environment that requires a maintainer's manual approval,
   so a merged pull request can't publish anything by itself.
4. Publishes everything as a GitHub release, tagged with the date (`2026.12.03`), and updates
   the gallery website from the same files.

### 12.2 The index

```json
{
  "format": 1,
  "released": "2026-12-03T10:00:00Z",
  "engine": "1.0",
  "themes": [
    {
      "id": "aurora",
      "version": "1.2.0",
      "engine": "1.0",
      "name": "Aurora",
      "description": "Soft gradients and rounded cards.",
      "authors": ["Jane Doe"],
      "licence": "MIT",
      "modes": ["light", "dark"],
      "archive": "aurora-1.2.0.tar.gz",
      "sha256": "…",
      "size": 48213,
      "previews": { "light": "aurora-1.2.0-light.webp", "dark": "aurora-1.2.0-dark.webp" }
    }
  ],
  "revoked": [
    { "id": "example", "versions": ["<1.0.3"], "reason": "Hid the banner in dark mode", "severity": "security" }
  ]
}
```

### 12.3 The gallery in yasp

The gallery is under Status pages → Theme → Browse themes.

- yasp contacts GitHub **only when an admin opens the gallery or clicks Check for updates**,
  plus the daily revocation check in 12.6. No theme content is sent anywhere; only the index and
  archives are downloaded.
- yasp downloads `index.json` and its signature and verifies the signature against the public
  key compiled into yasp. If verification fails, the gallery shows an error and nothing else.
- Preview images are downloaded by yasp's server and served from it, so the admin's browser
  never contacts GitHub.
- Self-hosters can turn the gallery off entirely with `YASP_THEME_GALLERY=off`, or point it at
  their own mirror with `YASP_THEME_INDEX=<url>` and `YASP_THEME_KEY=<public key>`.

### 12.4 Installing

1. An admin with the owner or admin role clicks Install.
2. yasp downloads the archive and checks its SHA-256 against the signed index.
3. yasp runs its own validator on the archive. The repository's checks are not trusted blindly.
4. yasp stores the theme (section 10) and records the install in the audit log.
5. Installing does not apply the theme. The admin picks it for a page, with a live preview,
   and saves.

### 12.5 Updates

- When the index has a newer version of an installed theme, the dashboard shows "Update
  available" with the version's changes and its before/after screenshots.
- Nothing updates until an admin clicks Update. Pages keep using the installed version
  meanwhile.
- A theme whose `engine` needs a newer yasp is shown but can't be installed, with a note saying
  which yasp version it needs.

### 12.6 Revocation

- If an install has any gallery themes, yasp fetches the signed index once a day, only to read
  `revoked`.
- When an installed theme matches a revocation with `severity = "security"`, yasp:
  - switches every page using it to the default theme;
  - marks the theme as revoked so it can't be picked again;
  - tells admins by email and in the dashboard.

  This is the only time yasp changes a page's theme without an admin's action.
- Revocations with `severity = "notice"` only show a warning to admins.

### 12.7 Installing from a file

- Owners can upload a theme archive or a zipped theme folder, for private themes, air-gapped
  installs and testing.
- yasp runs the full validator on it. Such themes are marked "Not from the gallery" in the
  dashboard, and the upload is recorded in the audit log.
- Unsigned themes get exactly the same checks and the same browser restrictions as signed
  ones. Signing proves where a theme came from, not that it's safe; the validator and the
  security headers are what make it safe.

## 13. Versioning the engine

- The engine version is `MAJOR.MINOR`, independent of yasp's own version. yasp's release notes
  say which engine versions each release supports.
- A **minor** release only adds things: new tokens, parts, layout values or allowed properties.
  Every theme for `1.0` keeps working on `1.4`.
- A **major** release may rename or remove parts, tokens or options. When it does:
  - yasp supports the previous major version for at least two minor yasp releases, by keeping
    the old names as aliases;
  - the validator warns about deprecated names a full release before they're removed;
  - this repository updates its themes before the old major version is dropped.
- A theme declares the lowest engine it needs. yasp refuses a theme whose major version it
  doesn't support, and says why.

## 14. Threat model

What we defend against, and which layer stops it:

| Threat | Stopped by |
|---|---|
| A theme sends visitor data to another server (CSS `url()` requests, attribute selectors reading inputs) | Validator: no remote URLs, no attribute selectors on inputs. Security headers: no outside requests at all |
| A theme loads remote code or styles | Validator: no `@import`, no remote `url()`. Security headers |
| A theme runs script | No script or markup in the format; SVGs rewritten; security headers `script-src 'self'` |
| A theme writes misleading text ("All systems operational" during an outage) | `content` limited to 3 non-letter characters; no markup in themes |
| A theme hides an outage or an incident | Banner and active incidents fixed in place by the engine; hiding rules on protected parts; repository rendering checks |
| A theme puts a fake form or overlay over the page | No `position: fixed`; no markup; `sticky` only on a few parts |
| A malformed font or image attacks the browser or yasp | Fonts parsed by the validator and by the browser's sanitiser; images decoded and re-encoded; size limits |
| A malicious pull request reaches users | Maintainer review; release needs a manual approval step; signed index; yasp re-validates; revocation |
| The signing key or a maintainer account is compromised | yasp still re-validates every theme and the security headers still apply, so the damage is limited to the look of a page. Revocation and key rotation (a new key in the next yasp release) recover from it |
| GitHub is down or blocked | Built-in themes are compiled in; installed themes are stored locally; the gallery is optional |
| An unreadable theme (the original "MAJOR" badge problem) | Contrast rules on tokens; hatching never behind text; rendering checks on pixels |

Out of scope: a page admin who deliberately writes harmful custom CSS or header HTML on their
own page. That is the admin's own content and is governed by the existing custom CSS and HTML
sanitising, not by this spec.

## 15. Rollout plan

Each step ships on its own and is useful without the next.

1. **Contract in yasp.**
   - Add tokens and parts to yasp's stylesheet and markup. Port the default theme and the 8
     current themes onto them with no visual change, confirmed by screenshot comparison.
   - Fix the default theme's typography (three families, labels on the body face) and its
     partial-outage badges.
2. **The `yasp-theme` crate and command-line tool.** Built-in themes go through the same
   validator during yasp's build.
3. **Layout options** in yasp's templates, each tested on the sample pages.
4. **This repository.**
   - Move the 9 built-in themes here.
   - Add `CONTRIBUTING.md`, the sample pages, the CI checks and the gallery website.
   - yasp compiles its built-ins from a pinned commit of this repository.
5. **Install from a file** in the dashboard: the `themes` table, the upload flow and the audit log.
6. **The gallery:** signed releases, browsing, installing, updates and revocation.

## 16. Open decisions

These need a decision from yasp's maintainers before the step that depends on them.

1. **Signing key custody (step 6).**
   - Recommended: a minisign key in a GitHub deployment environment with required reviewers,
     plus an offline backup key whose public half also ships in yasp, for rotation.
   - Alternative: sign on a maintainer's machine only.
2. **Gallery default (step 6).**
   - Recommended: the gallery is available, but yasp makes no request until an admin opens it.
   - Alternative: off until enabled in settings.
3. **Revocation without an admin (step 6).**
   - Recommended: security revocations switch pages to the default theme automatically.
   - Alternative: warn only, and leave the theme in place.
4. **Default typography (step 1).** Chosen from mockups before step 1 lands.
