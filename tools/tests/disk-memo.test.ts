// Values kept on disk between test runs (tools/disk-memo.ts): made once for a key and stamp, made
// again when either changes or the file is broken, and only the newest stamps kept.
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { hashFiles, hashOf, onDisk } from '../disk-memo.ts';

const kind = `test-${process.pid}`;
const home = join(import.meta.dirname, '../../node_modules/.cache/made', kind);
afterAll(() => rmSync(home, { recursive: true, force: true }));

it('reads what was made, and makes it again for another key, stamp or a broken file', () => {
  let made = 0;
  const make = () => ({ n: (made += 1), tiles: new Uint8Array([1, 2, 3]), gone: undefined });
  const first = onDisk(kind, 'a', 'k', make);
  expect(onDisk(kind, 'a', 'k', make)).toEqual(first);
  expect(made).toBe(1);
  expect(onDisk(kind, 'a', 'other', make).n).toBe(2);
  expect(onDisk(kind, 'b', 'k', make).n).toBe(3);
  writeFileSync(join(home, 'a', `${hashOf('k')}.bin`), 'half a fi');
  expect(onDisk(kind, 'a', 'k', make).n).toBe(4);
  expect(onDisk(kind, 'a', 'k', make).n).toBe(4);
  onDisk(kind, 'c', 'k', make);
  expect(existsSync(home) && readdirSync(home)).toHaveLength(2);
});

it('stamps a folder by its files, so an edit of any makes a new stamp', () => {
  expect(hashFiles(['tools/tests'])).toBe(hashFiles(['tools/tests']));
  expect(hashFiles(['tools/tests'])).not.toBe(hashFiles(['tools/disk-memo.ts']));
  expect(hashOf('ab', 'c')).not.toBe(hashOf('a', 'bc'));
});
