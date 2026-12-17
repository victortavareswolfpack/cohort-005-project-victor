// Fails when a file is too big for an agent to read and edit in one go.
// Tokens are estimated as bytes / 4, which is close enough for code.
//
// Usage:
//   node scripts/check-file-tokens.js <file>...   check these files (the hook)
//   node scripts/check-file-tokens.js             check every tracked file
//
// Files that were already over the limit are listed, with their size, in
// scripts/file-tokens-baseline.json. A listed file may shrink but not grow,
// so an unrelated change to one is never forced to split it. Splitting one is
// a decision of its own: it lands in its own commit, and lowers or removes the
// file's entry.

import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";

const MAX_TOKENS = 5000;
const BYTES_PER_TOKEN = 4;
const BASELINE_FILE = "scripts/file-tokens-baseline.json";

// Generated files that nobody edits by hand, and workflow files, which
// GitHub reads as one file each and which cannot be split.
const IGNORED = [
  /(^|\/)package-lock\.json$/,
  /^drizzle\//,
  /^\.github\/workflows\/[^/]+\.yml$/,
];

/** @type {Record<string, number>} */
const baseline = JSON.parse(readFileSync(BASELINE_FILE, "utf8"));

const isBinary = (contents) => contents.subarray(0, 8000).includes(0);
const isPlainFile = (file) => {
  try {
    return lstatSync(file).isFile();
  } catch {
    return false;
  }
};
const tokensOf = (contents) => Math.ceil(contents.length / BYTES_PER_TOKEN);

const checkAll = process.argv.length <= 2;
const files = checkAll
  ? execFileSync("git", ["ls-files"], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean)
  : process.argv.slice(2);

const measured = files
  .map((file) => file.replaceAll("\\", "/").replace(`${process.cwd()}/`, ""))
  .filter((file) => !IGNORED.some((pattern) => pattern.test(file)))
  .filter(isPlainFile)
  .map((file) => ({ file, contents: readFileSync(file) }))
  .filter(({ contents }) => !isBinary(contents))
  .map(({ file, contents }) => ({ file, tokens: tokensOf(contents) }));

const grown = measured.filter(
  ({ file, tokens }) => file in baseline && tokens > baseline[file]
);
const oversized = measured.filter(
  ({ file, tokens }) => !(file in baseline) && tokens > MAX_TOKENS
);

// A full run also catches entries that no longer earn their place: the file
// is gone or back under the limit, so the entry would let it grow again.
const stale = checkAll
  ? Object.keys(baseline).filter((file) => {
      const found = measured.find((m) => m.file === file);
      return !found || found.tokens <= MAX_TOKENS;
    })
  : [];

if (grown.length > 0) {
  console.error(
    `These files are on the oversized list (${BASELINE_FILE}) and grew:\n`
  );
  for (const { file, tokens } of grown) {
    console.error(`  ${file}: ~${tokens} tokens, listed at ${baseline[file]}`);
  }
  console.error(`
Put the new code in a new file, so the listed file does not grow. Splitting
the listed file instead is its own change: commit the split on its own, before
the change that needed it, and lower or remove its entry.
`);
}

if (oversized.length > 0) {
  console.error(`These files are over ${MAX_TOKENS} tokens (bytes / 4):\n`);
  for (const { file, tokens } of oversized) {
    console.error(`  ${file}: ~${tokens} tokens`);
  }
  console.error(`
Split each file before you commit. Do not delete code or squash it onto fewer
lines to get under the limit. Commit the split on its own, before the change
that needed it, so the move and the change can be reviewed apart.

How to split:
- Find the seams. Look for groups of functions, components, or tests that
  change together and share little with the rest of the file.
- Route modules (app/routes/*): keep the loader, action, and page component in
  the route file. Move the business logic into a module in app/modules/ and
  sub-components into their own files in app/components/.
- Logic that is already in a module (app/modules/<name>/): split it into more
  files under lib/. Keep the entry points (index.ts, index.server.ts) small. Do
  not add a barrel file. See app/modules/README.md.
- Tests: split by the behaviour under test, one file per area (for example
  <name>.refunds.test.ts, <name>.permissions.test.ts). Move shared fixtures
  into a fixtures file in the same tests/ folder.
- Scripts and seed data: move large data literals into their own files and
  import them.

When you are done, run \`npm run check\` and commit again.
`);
}

if (stale.length > 0) {
  console.error(
    `These entries in ${BASELINE_FILE} are gone or under ${MAX_TOKENS} tokens. Remove them:\n`
  );
  for (const file of stale) console.error(`  ${file}`);
  console.error("");
}

if (grown.length + oversized.length + stale.length > 0) process.exit(1);
