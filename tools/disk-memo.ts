// Test runs only: values that take long to make and depend on nothing but their key, kept on disk
// so vitest's workers, and the next run, read them instead of making them again (8P review fixes,
// V-428: making new worlds was half the quick tier's test time). Kept under node_modules/.cache, a
// folder a `stamp`; the stamp must change whenever the code that makes the value does. Only the
// newest stamps stay, since each edit of the engine starts a new one. Any trouble reading or
// writing means the value is made as if there were no cache.
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deserialize, serialize } from 'node:v8';
import { threadId } from 'node:worker_threads';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HOME = join(ROOT, 'node_modules/.cache/made');
/** Stamps kept a kind: this one and the one before, for going back and forth over an edit. */
const KEEP = 2;

export const hashOf = (...parts: readonly (string | Uint8Array)[]): string => {
  const h = createHash('sha256');
  for (const p of parts) h.update(p).update('\0');
  return h.digest('hex').slice(0, 24);
};

/** A hash of every file under `paths` (from the repository's root), names and bytes. */
export function hashFiles(paths: readonly string[]): string {
  const parts: (string | Uint8Array)[] = [process.version];
  const read = (path: string): void => {
    const full = join(ROOT, path);
    if (!statSync(full).isDirectory()) return void parts.push(path, readFileSync(full));
    for (const name of readdirSync(full).sort())
      if (!/\.(test\.ts|md)$/.test(name)) read(`${path}/${name}`);
  };
  paths.forEach(read);
  return hashOf(...parts);
}

/** Drops all but the newest stamps of `kind`. */
function prune(kind: string): void {
  const dirs = readdirSync(join(HOME, kind))
    .map((name) => join(HOME, kind, name))
    .map((dir) => ({ dir, at: statSync(dir).mtimeMs }))
    .sort((a, b) => b.at - a.at);
  for (const { dir } of dirs.slice(KEEP)) rmSync(dir, { recursive: true, force: true });
}

/** The value of `key` under `kind` and `stamp`, from disk, else made by `make` and kept. */
export function onDisk<T>(kind: string, stamp: string, key: string, make: () => T): T {
  const dir = join(HOME, kind, stamp);
  const file = join(dir, `${hashOf(key)}.bin`);
  try {
    return deserialize(readFileSync(file)) as T;
  } catch {
    // Not made yet.
  }
  const value = make();
  try {
    if (mkdirSync(dir, { recursive: true })) prune(kind);
    // Written beside and moved into place, so no other worker reads half a file.
    const part = `${file}.${process.pid}-${threadId}`;
    writeFileSync(part, serialize(value));
    renameSync(part, file);
  } catch {
    // No cache, then.
  }
  return value;
}
