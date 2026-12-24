// The build's version (tools/version.ts stamps it when Vite builds): its label,
// commit and build time on the Saves sheet.
import { el } from './dom.ts';

declare const __BUILD__: { label: string; commit: string; builtAt: string } | undefined;

const build =
  typeof __BUILD__ === 'undefined' ? { label: 'v?', commit: 'local', builtAt: '' } : __BUILD__;

/** The Saves sheet's line: label, commit and when it was built. */
export function versionLine(): HTMLElement {
  const built = build.builtAt
    ? new Date(build.builtAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
    : 'not stamped';
  return el(
    'p',
    { class: 'aside', 'data-testid': 'version-line' },
    `Version ${build.label} · build ${build.commit} · built ${built}`,
  );
}
