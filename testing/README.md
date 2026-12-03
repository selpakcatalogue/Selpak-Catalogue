# Testing toolkit

Everything here runs on this computer. Nothing is uploaded, and no tool sends usage data.
Reports are written to `testing/reports/` (git-ignored). Open `testing/reports/final/index.html`
for the dashboard.

**Start here for the audit itself:** [`../minimax.md`](../minimax.md) is a complete handover — the
project, the safety rules, every tool and every result, all 71 findings with their proof, what was
not covered, and the exact steps to continue. `HANDOFF.md` is the working notes behind it.

## Before you start: the database is the live one

The local site and the live site share one Supabase database. There is no test database yet.

| Safe at any time (read-only) | Needs care (writes to the live database) |
|---|---|
| unit tests, lint, type-check, all `scan:*`, `quality:*` | `npm run test:e2e` (signs in, places and cancels test orders, edits a test product) |
| `test:browsers`, `test:a11y`, `test:api`, `test:bruno`, `test:puppeteer`, `test:cypress` | ZAP "Attack" / active scan (never, on this database) |
| `audit:*`, `visual:*`, `load:k6`, `load:ramp` (10 and 25 users) | load tests above 25 users |

## Run the site first

Most checks need the site running on port 3200:

```
npx next build
npx next start -p 3200
```

Do not run `next build` while `npm run dev` is running; stop the dev server first.

## Commands

| Command | Tool | What it checks | Report |
|---|---|---|---|
| `npm run typecheck` | TypeScript | types | terminal |
| `npm run lint` | ESLint | project rules | terminal |
| `npm run test:unit` / `test:coverage` | Vitest, React Testing Library | plain logic and components (`src/**/*.test.ts(x)`) | `coverage/index.html` |
| `npm run test:browsers` | Playwright | every public page in Edge, Firefox and WebKit at phone, tablet, laptop and desktop sizes: console errors, broken images, dead links, sideways scrolling; plus search, sort, menus and form validation | `reports/functional/` |
| `npm run test:e2e` | Playwright | full shopping and admin flows with the test accounts (**writes**) | terminal |
| `npm run test:a11y` | axe-core | accessibility of the public pages, desktop and phone | `reports/accessibility/` |
| `npm run audit:pa11y` | Pa11y | a second accessibility engine, one page | terminal |
| `npm run test:api` | Supertest | search API, robots, sitemap, 404, headers | terminal |
| `npm run test:bruno` | Bruno | the same API as a collection you can open in the Bruno app | terminal |
| `npm run test:cypress` / `cypress:open` | Cypress | smoke test in a second engine | terminal |
| `npm run test:puppeteer` | Puppeteer | page errors, load time, screenshots | `reports/puppeteer/` |
| `npm run audit:lighthouse` | Lighthouse CI | performance, accessibility, best practices, SEO for 5 pages | `reports/performance/lighthouse/` |
| `npm run load:k6` | k6 | 3 users for 15 seconds | terminal |
| `npm run load:ramp` | k6 | 10 users, then 25 users | `reports/performance/k6-*.json` |
| `npm run load:artillery` | Artillery | 1 new visitor a second for 15 seconds | terminal |
| `npm run load:autocannon` | autocannon | raw speed of the home page | terminal |
| `npm run visual:reference` then `visual:test` | BackstopJS | saves pictures of 4 pages, later compares against them | `reports/backstop/html_report/` |
| `npm run scan:secrets` | Gitleaks | passwords or keys in the code and its history | terminal |
| `npm run scan:semgrep` | Semgrep | security rules for TypeScript, React, Next.js | terminal |
| `npm run scan:trivy` | Trivy | vulnerable packages, secrets, risky config | terminal |
| `npm run scan:zap` | OWASP ZAP | passive scan: headers, cookies, leaks (no attack) | `reports/security/zap-passive.html` |
| `npm run scan:sonar` | SonarQube (local) | bugs, code smells, duplication, coverage | `http://127.0.0.1:9000` |
| `npm run quality` | SonarJS rules via ESLint, ts-unused-exports, jscpd, npm audit | quality, unused code, copy-paste, package advisories | terminal |
| `npm run report` | this toolkit | builds the dashboard from all the reports above | `reports/final/index.html` |

Notes

- Browsers: the installed Microsoft Edge is used for Chromium. Firefox and WebKit come from
  `npx playwright install firefox webkit`. Phone and tablet runs are emulation, not real devices.
- SonarQube: start the server with `C:\Users\rosha\tools\sonar-start.cmd` and wait about four
  minutes for "SonarQube is operational". The token is in `.env.sonar.local` (git-ignored).
- ZAP with a window: `C:\Users\rosha\tools\zap.cmd`. Do not use "Automated Scan" or "Attack".
- Database viewer: DBeaver Community is installed. To connect, copy the connection details from
  Supabase -> Project Settings -> Database. Use a read-only role if you only want to look.
- Lighthouse numbers measured on this computer vary from run to run; compare runs, do not treat
  one number as exact.

## Why some similar tools are both here

| Tools | Different job |
|---|---|
| Playwright / Cypress / Puppeteer | Playwright is the main suite (three engines). Cypress is a second opinion from a different engine. Puppeteer is for quick scripts and screenshots. |
| axe-core / Pa11y / Lighthouse | Different rule sets; each catches things the others miss. |
| k6 / Artillery / autocannon | k6 for realistic shopper journeys in steps, Artillery for arrival-rate tests, autocannon for the raw speed of one address. |
| Semgrep / SonarQube / ESLint | ESLint on every save, Semgrep for security patterns, SonarQube for the overall picture and history. |
| Gitleaks / Trivy | Gitleaks reads the whole git history for secrets; Trivy checks installed packages against known vulnerabilities. |

Not installed, on purpose: Jest (Vitest does the same job and the two clash), Postman (needs an
account and keeps collections in its cloud; Bruno is the local replacement), pgAdmin (DBeaver
covers it), MongoDB Compass and SQLite Browser (this project uses neither).

## External services (prepared, not active)

Sentry, BrowserStack and Maze need accounts and send data to other companies. Templates and
steps are in `testing/config/external/`. Nothing is connected.

## GitHub Actions

`.github/workflows/tests.yml` runs the read-only checks on every pull request and push. It does
not deploy; Vercel keeps deploying as before. It needs two repository variables (see the top of
that file). The shopping suite is not run there because it would write to the live database.

## Bug register

`testing/bug-register.json` is the list kept by hand. To mark something fixed, change its
`status` to `fixed` (or `wontfix`) and run `npm run report`. Problems found by the tools are
added to the dashboard automatically as `AUTO-…` items each time the report is built.

## Folders

```
functional/     read-only browser checks (all engines and screen sizes)
accessibility/  axe-core test, Pa11y settings
api/            Supertest tests, Bruno collection
performance/    k6 and Artillery scripts
security/       ZAP plan, SonarQube scan script
visual/         BackstopJS settings and reference pictures
e2e/            Puppeteer script        (the main Playwright suite is in ../e2e)
config/         configuration for all tools, report builder, external-service templates
test-data/, screenshots/, videos/, logs/, database/, unit/, integration/   reserved, mostly empty
reports/        output (git-ignored)
```
