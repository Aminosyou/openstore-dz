// Run knip with oxc-parser's "raw transfer" disabled.
//
// oxc-parser (used by knip through its TypeScript parser) can reserve one
// ~6 GiB ArrayBuffer per parsed file in raw-transfer mode. Node 26 refuses the
// second reservation in the same process, and knip parses several files, so
// `knip` dies with `RangeError: Array buffer allocation failed`. The documented
// opt-out must be set before knip loads; this wrapper sets it, then hands over
// to knip's own CLI. No dependency or Node version is changed.
process.env.KNIP_DISABLE_RAW_TRANSFER = "1";

const knipEntry = new URL(import.meta.resolve("knip"));
await import(new URL("../bin/knip.js", knipEntry).href);
