# First public deploy: security check

Written by the `security-check` skill. Status and Approved by change only from the owner's answer on the approval form.

- **Date:** 2026-12-05
- **Commit:** 30376b4
- **Status:** Pending
- **Approved by:**

Vulcan is already live: Vercel deploys `main` (AGENTS.md; `vercel.json` `git.deploymentEnabled` allows `main` only, so branches get no previews). This check runs in the AI-Master v8.5.0 upgrade PR, which brings the first-deploy guard to a live project (master v8.0.0, D-093 Q5). The deploy is static files: a single-player browser game with no server, no sign-in and no keys; saves stay in the browser (V-004).

## Scans

| Scan | Result | Findings |
|---|---|---|
| Key patterns (files) | ok |  |
| Key patterns (history) | ok |  |
| npm audit | ok |  |
| gitleaks | not installed |  |
| osv-scanner | not installed |  |

Checklist (SEC-1 to SEC-10) over the whole repo:

- SEC-1, SEC-7: the scans above find nothing.
- SEC-2 to SEC-5: no Supabase, no tables, no routes, no server functions, no sign-in.
- SEC-6: the only `innerHTML` write in `src` is a constant (`src/ui/healthtab.ts:32`); UI text goes through `textContent` and `setAttribute`. No Content-Security-Policy (F1).
- SEC-8: no security headers (F1).
- SEC-9: no model is called at run time; PixelLab art is made offline and committed (`art/PROVENANCE.md`).
- SEC-10: no outside data file or feed; content is written in `src/content`, art provenance is in `art/PROVENANCE.md`, and `story-generator` is Morgan's own repo.

`/security-review` (step 4) ran headless on Sonnet over the whole tree (measured $0.32): "no high-confidence vulnerabilities found". It names the same constant `innerHTML`, the `?seed=` URL parameter reaching only a regex and `encodeURIComponent`, no `eval` or `new Function`, `postMessage` only to the app's own worker, and no `github.event` values interpolated in `ci.yml`.

Pen test: not run. The app has no sign-in and no backend, so there is no route to probe (`docs/security/scope.md`).

## Findings

### F1 No Content-Security-Policy or security headers (SEC-6, SEC-8)

- **Severity:** low
- **Evidence:** `vercel.json:1` "{" (the file has no `headers` key; `index.html` has no CSP meta tag)
- **Reproduction:** `npm run build && npx vite preview --port 4179`, then `curl -sI http://localhost:4179/` prints `HTTP/1.1 200 OK` and no `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options` or `Referrer-Policy` line; `grep -ci Content-Security-Policy dist/index.html` prints `0`. Local preview only; Vercel may add its own headers, which were not checked (no request to production).
- **Fix or Accepted:** Accepted (Morgan in chat, 2026-12-05: "All recommended", relayed option "approve, and accept the missing headers for now"; V-296): no player or outside text reaches HTML, and there is nothing to steal (no sign-in, no keys). A `headers` block in `vercel.json` comes later as a fix slice, tested on the production build.

Status stays Pending until Morgan's answer is saved on the approval form: the form could not be published (artifact limit 1000 of 1000), and the guard reads only a form link.
