# Fixtures

The sample status pages every theme is checked against (SPEC.md 11.3). Each file is one page.
`yasp theme-fixtures fixtures --themes <id>` makes a page `<id>--<file name>` for each, so you
can look at a theme in every state a page can be in:

| File | What it shows |
|---|---|
| `operational.toml` | Everything working, with some past trouble in the bars |
| `degraded.toml` | One component degraded, nothing declared yet |
| `partial.toml` | A partial outage set by hand |
| `major.toml` | A major outage with an active critical incident and its updates |
| `maintenance.toml` | Maintenance in progress and maintenance coming up |
| `many.toml` | 40 components in five groups |
| `german.toml` | A German page with long names and descriptions |
| `japanese.toml` | A Japanese page, for fonts without Latin-only glyphs |

Each page's history, incident and subscribe pages are checked too. Names and history are
invented.
