/**
 * Fails when dist/report.js or dist/worker.js uses what build.target's
 * browsers lack and Vite does not lower (see dist-browser-issues.js).
 *
 * Usage: node scripts/check-dist-browsers.js [files...]
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { findIssues } from './dist-browser-issues.js';

const DEFAULT_FILES = ['dist/report.js', 'dist/worker.js'];

// Each entry passes one finding with this exact message in a file of this name.
const ALLOWED = [
  {
    file: 'report.js',
    // tinykeys 3 builds it only for a key written in parentheses, which useKey never uses.
    message: 'RegExp("^(?:" + … + ")$", "iv") uses the regex v flag',
  },
];

const position = (source, offset) => {
  const lines = source.slice(0, offset).split('\n');
  return `${lines.length}:${lines[lines.length - 1].length + 1}`;
};

const main = (files) => {
  const allowed = ALLOWED.map((entry) => ({ ...entry, used: false }));
  let failed = false;
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const { offset, message } of findIssues(source)) {
      const entry = allowed.find(
        (a) =>
          !a.used && a.file === path.basename(file) && a.message === message,
      );
      if (entry) {
        entry.used = true;
        continue;
      }
      failed = true;
      process.stderr.write(`${file}:${position(source, offset)}: ${message}\n`);
    }
  }
  for (const entry of allowed.filter((a) => !a.used)) {
    process.stderr.write(
      `Unused entry in ALLOWED (${entry.file}): ${entry.message}. Remove it from scripts/check-dist-browsers.js.\n`,
    );
  }
  if (failed) {
    process.stderr.write(
      'Vite does not lower these for build.target. Keep the dependency that brought them on the version before (packageRules in renovate.json), or add an entry to ALLOWED in scripts/check-dist-browsers.js when the code never runs.\n',
    );
    process.exit(1);
  }
  process.stdout.write(
    `No unsupported regex or built-ins in ${files.join(', ')}\n`,
  );
};

main(process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_FILES);
