# yasp themes

Themes for [yasp](https://github.com/yasp-dev/yasp) status pages: the ones yasp ships with, and
the place to propose new ones.

| Theme | Look |
|---|---|
| Neo-brutalist | Thick outlines, hard shadows, loud status band (yasp's default) |
| Minimalist | White space and hairlines, no boxes |
| Constructivism | Cream, black and crimson, diagonal wedges |
| Glassmorphism | Frosted cards over soft colour |
| Neumorphism | Soft surfaces pressed out of the page |
| Claymorphism | Puffy, rounded, pastel |
| Skeuomorphism | Metal, linen and a backlit display |
| Material | Tonal surfaces and elevation |
| Bento grid | Rounded tiles of different sizes |
| Plain | Neutral and quiet: system fonts, thin lines, compact rows |
| Swiss | Black, white and red, big type on a strict grid |
| Broadsheet | Newsprint, serif headlines and ruled columns |
| Arctic | Cool blue-greys, rounded cards and soft shadows |
| High contrast | Black and white, thick lines and larger text |
| Midnight | Deep navy with glowing status lights |
| Blueprint | A drafting sheet: grid lines, dashed frames, technical labels |
| Sunrise | Warm gradients behind soft, rounded cards |
| Grove | Earthy cream and moss, serif headings |
| Phosphor | A green-screen terminal with a blinking cursor |

Every theme has a light and a dark version, and status colours keep their meaning in all of them.

## How it fits together

- [SPEC.md](SPEC.md) defines what a theme is and what it may change.
- [`themes/`](themes) holds one folder per theme: a `theme.toml` (colours, fonts, layout) and
  usually a `theme.css`.
- [`catalogue.toml`](catalogue.toml) lists the themes yasp compiles in, in the order its theme
  picker shows them. yasp copies them with `cargo xtask sync-themes`.
- Every theme goes through `yasp-theme`, the validator that lives in the yasp repository, both
  here and inside yasp itself.
- [`fixtures/`](fixtures) holds the sample status pages. On every pull request, CI renders the
  changed theme on each of them in Chromium and Firefox, checks what the browser shows, and
  comments with screenshots ([`.github/`](.github)).

## Making a theme

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Apache-2.0 unless a theme says otherwise in its `theme.toml` and `LICENSE`.
