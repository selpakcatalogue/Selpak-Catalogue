// k6 load smoke test. Deliberately SMALL: the local site reads from the real Supabase project
// (free plan), so a heavy test would hammer the live database. Never point this at the live site.
//
// Start the site first:  npx next build && npx next start -p 3200
// Run:                   npm run load:k6
import { check, sleep } from "k6";
import http from "k6/http";

const BASE = __ENV.TEST_BASE_URL || "http://localhost:3200";
// Safety: a load test against a deployed site also loads its real database.
// It only runs against another address when ALLOW_REMOTE_LOAD_TEST=yes is set on purpose.
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE) && __ENV.ALLOW_REMOTE_LOAD_TEST !== "yes") {
  throw new Error(`Refusing to load-test ${BASE}. Set ALLOW_REMOTE_LOAD_TEST=yes if you really mean it.`);
}

export const options = {
  vus: Number(__ENV.K6_VUS || 3),
  duration: __ENV.K6_DURATION || "15s",
  thresholds: {
    http_req_failed: ["rate<0.01"], // fewer than 1% of requests may fail
    http_req_duration: ["p(95)<2500"], // 95% of requests answer within 2.5 s
  },
};

export default function shopper() {
  const home = http.get(`${BASE}/`);
  check(home, { "home answers 200": (r) => r.status === 200 });

  const categories = http.get(`${BASE}/categories`);
  check(categories, { "categories answers 200": (r) => r.status === 200 });

  const search = http.get(`${BASE}/api/search?q=toilet`);
  check(search, {
    "search answers 200": (r) => r.status === 200,
    "search returns products": (r) => Array.isArray(r.json("products")),
  });

  sleep(1);
}
