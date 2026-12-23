import { expect, it } from 'vitest';
import { content, contentHash, hashContent, rawContent } from './index.ts';
import { OLD_NAME } from './places.ts';

it('no text names a page by its old name, and saves made before still open', () => {
  expect(OLD_NAME.exec(JSON.stringify(content))).toBeNull();
  expect(contentHash).toBe(hashContent(rawContent));
});
