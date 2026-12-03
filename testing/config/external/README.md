# External services: prepared, NOT active

Nothing in this folder is connected to anything. These three services run on other companies'
computers, need an account, and receive data from the site or about it. They stay off until the
owner creates an account and follows the steps below.

| Service | What it is for | Sends where | Status |
|---|---|---|---|
| Sentry | Records errors and slow pages that real shoppers hit on the live site | sentry.io (or a self-hosted Sentry) | Not installed. Template files in `sentry/`. |
| BrowserStack | Runs the browser tests on real phones and real Safari / Chrome / Firefox | browserstack.com | Not installed. `browserstack.yml` template here. |
| Maze | Real people try the site and answer questions (usability study) | maze.co | No code needed. Study plan in `maze-study-plan.md`. |

Local alternatives that are already working, with no account:

- Errors: the browser tests fail on any console or script error (`npm run test:browsers`), and
  Vercel keeps runtime logs for the live site.
- Cross-browser: Playwright runs Edge (Chromium), Firefox and WebKit (Safari's engine) on this
  computer, with phone and tablet emulation. That is emulation, not real devices.
- Usability: no local substitute. Only real people can do this.

## Sentry (error and performance monitoring)

Sentry is a cloud monitoring service, so turning it on means error reports (page address, browser,
error text, and whatever the code attaches) leave the site for Sentry's servers. Decide that first.

1. Create a project at sentry.io (platform: Next.js). Copy the DSN. The DSN is not a secret; it
   only allows sending reports. The **auth token** (for uploading source maps) IS a secret.
2. `npm install @sentry/nextjs`
3. Copy the three files from `sentry/` to the places named at the top of each file.
4. In Vercel -> Project -> Settings -> Environment Variables add:
   - `NEXT_PUBLIC_SENTRY_DSN` = the DSN (Production and Preview)
   - `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` only if readable stack traces are wanted
     (mark the token as Sensitive; never put it in a file in this repository)
5. Deploy. With no DSN set the files do nothing, so local development stays silent.
6. Check it works: open the site, run `throw new Error("sentry test")` from the browser console
   on a page, and look for it in Sentry. Until that shows up, Sentry is not "active".

Keep `sendDefaultPii: false` (no IP addresses or cookies), and do not attach customer names,
phones, addresses or order contents to events.

## BrowserStack (real devices and browsers)

1. Create an account at browserstack.com. Copy the username and access key (Account -> Settings).
2. `npm install --save-dev browserstack-node-sdk`
3. Copy `browserstack.yml` to the project root.
4. Set the two values as environment variables for the terminal (never in a file):
   `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY`. In GitHub Actions add them as Secrets.
5. BrowserStack's computers must reach the site. Either test the deployed address
   (`TEST_BASE_URL=https://<your-site>`), or keep `browserstackLocal: true` to tunnel to
   `localhost:3200`.
6. Run: `npx browserstack-node-sdk playwright test -c testing/config/playwright.cross-browser.config.ts`

Only the read-only checks in `testing/functional/` are meant for BrowserStack. Do not run the
shopping suite (`e2e/`) there: it signs in with the test accounts and places test orders.

## Maze (usability testing with real people)

Maze needs no installation. It shows a link to the site (or to a Figma prototype) to testers and
records where they click and what they answer. See `maze-study-plan.md` for a ready study:
tasks, success criteria and questions. Testers must use a test account and the test payment mode;
they must never be given the admin login.
