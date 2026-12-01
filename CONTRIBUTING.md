# Contributing a theme

Thanks for making one. A theme is a folder with a `theme.toml` and, if tokens and layout options
aren't enough, a `theme.css`. [SPEC.md](SPEC.md) has the full rules; this is the short version.

## 1. Get the validator

`yasp-theme` checks a theme against the specification. It ships with every yasp release
(`yasp-theme-<arch>-unknown-linux-musl` on the release page), or build it from source:

```sh
cargo install --git https://github.com/yasp-dev/yasp yasp-theme --locked
```

## 2. Start from the template

```sh
cd themes
yasp-theme new my-theme
```

The folder name is the theme's id: lowercase letters, digits and hyphens.

## 3. Design it

- **Start with `theme.toml`.** Colours, fonts, corners, shadows and spacing are tokens
  ([spec section 4](SPEC.md#4-design-tokens)), and the page's arrangement is layout options
  ([section 5](SPEC.md#5-layout-options)). Many themes need nothing else.
- **Use `theme.css` for the rest.** Selectors start from a part, such as `.y-banner` or `.y-card`
  ([section 6.2](SPEC.md#62-parts)); yasp's other class names can change in any release.
- **Light and dark values go in `theme.toml`** (`[tokens.dark]`, `[vars.dark]`), never in CSS.
- **Keep it readable.** The validator checks contrast in both modes. Status colours must stay
  recognisable: green is fine, red is an outage, and so on.

To see your theme on a real page, add its id to `catalogue.toml`, copy this repository into a yasp
checkout with `cargo xtask sync-themes <this checkout>`, and run yasp
(`cargo run -p yasp -- demo-seed && cargo run -p yasp -- serve`). Pick it under Status pages →
Theme.

## 4. Check it

```sh
yasp-theme check themes/my-theme
```

Fix everything it reports. Each problem names the file, the line and the section of the
specification it breaks.

## 5. Open a pull request

- One theme per pull request.
- Include light and dark screenshots of the status page in the description.
- Changes to an existing theme bump its `version`.
- A maintainer reviews every theme. Themes must not copy another product's or company's brand,
  and contain no text or images beyond decoration ([section 11.4](SPEC.md#114-rules-for-themes)).

New themes start out available to install from the gallery once it exists; the maintainers
decide which ones yasp compiles in.
