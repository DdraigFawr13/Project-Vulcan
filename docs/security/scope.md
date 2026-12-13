# Security scope

What the `security-check` skill may test, and how. Pen tests run against the project's own local build only (D-090): every URL here is `localhost`, `127.0.0.1` or `[::1]`.

- **App URL:** http://localhost:4173 (`npx vite preview` of `npm run build`)
- **Supabase URL:** none
- **Login:** none; the game has no sign-in and no server

## Accounts

None: there is no sign-in. Anyone who opens the page plays alone; saves stay in the browser (V-004).

- anon

## Probes

None: no route reads or changes an owned object. The deploy is static files from `dist/` (`vercel.json`).

## Stop

Stop and tell the owner when any of these happens:

- A target, redirect or URL is not local. Never test production, staging, or a hosted Vercel or Supabase project.
- A probe would flood requests, test denial of service, or reach another tenant's data.
- A response holds data that is not from a test account.
- Anyone (a provider, a host, a person) asks you to stop.
- A step would need an AI attacker tool (Strix, Shannon, PentestGPT): only with the owner's approval for that run.
