# Optional: readable stack traces (source maps)

Without this step Sentry still receives errors, but the file names and line numbers point at the
built, minified code. To get the original file and line, wrap the config in `next.config.ts`:

```ts
import { withSentryConfig } from "@sentry/nextjs";

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN, // set in Vercel only, marked Sensitive
  silent: !process.env.CI,
  telemetry: false, // do not send Sentry's own build telemetry
});
```

Before relying on it, run `npm run build` and the browser tests: this project uses Next.js 16 with
`cacheComponents` and Turbopack, and the wrapper has not been tried with it here.

Environment variables (Vercel, never in a committed file):

| Name | Secret? | Used for |
|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | No (it is sent to every browser) | Where reports are sent |
| `SENTRY_ORG`, `SENTRY_PROJECT` | No | Which Sentry project gets the source maps |
| `SENTRY_AUTH_TOKEN` | **Yes** | Uploading source maps during the build |
