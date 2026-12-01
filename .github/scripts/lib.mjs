// Small helpers the CI scripts share. Parses only what they need from the TOML files.

/** The `builtin` list of catalogue.toml. */
export const builtin = (text) => {
  const m = text.match(/^builtin\s*=\s*\[([^\]]*)\]/m);
  return m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [];
};

/** A theme.toml's `version`. */
export const version = (toml) => (toml.match(/^version\s*=\s*"([^"]+)"/m) || [])[1];
