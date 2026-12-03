// k6 stepped load test: one fixed number of virtual users per run, so each step can be read
// and approved before the next. READ-ONLY pages only (home, shop, categories, product, search).
//
//   Start the site:  npx next build && npx next start -p 3200
//   One step:        k6 run --no-usage-report -e K6_VUS=10 testing/performance/k6-ramp.js
//   All safe steps:  npm run load:ramp        (10 and 25 users; summary JSON in testing/reports/performance)
//
// SAFETY
//  - The local site reads the REAL Supabase database (free plan). Pages are cached by Next.js, so
//    most requests never reach the database, but search does. Do not go past 50 users without
//    looking at the previous step first, and never run 100+ users against the live site.
//  - The script refuses any address other than localhost unless ALLOW_REMOTE_LOAD_TEST=yes is set.
import { check, group, sleep } from "k6";
import http from "k6/http";
import { Rate, Trend } from "k6/metrics";

const BASE = __ENV.TEST_BASE_URL || "http://localhost:3200";
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE) && __ENV.ALLOW_REMOTE_LOAD_TEST !== "yes") {
  throw new Error(`Refusing to load-test ${BASE}. Set ALLOW_REMOTE_LOAD_TEST=yes if you really mean it.`);
}
const VUS = Number(__ENV.K6_VUS || 10);
const HOLD = __ENV.K6_HOLD || "30s";
const PRODUCT = __ENV.K6_PRODUCT || "/product/tp-comfort-4";

const pageTime = { home: new Trend("t_home", true), shop: new Trend("t_shop", true), product: new Trend("t_product", true), search: new Trend("t_search", true) };
const serverErrors = new Rate("server_errors");

export const options = {
  stages: [
    { duration: "10s", target: VUS }, // ramp up
    { duration: HOLD, target: VUS }, // hold
    { duration: "5s", target: 0 }, // ramp down
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<3000"],
    server_errors: ["rate<0.01"],
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "max"],
};

function get(name, path) {
  const response = http.get(`${BASE}${path}`, { tags: { page: name } });
  pageTime[name].add(response.timings.duration);
  serverErrors.add(response.status >= 500);
  check(response, { [`${name} answers 200`]: (r) => r.status === 200 });
  return response;
}

export default function shopper() {
  group("browse", () => {
    get("home", "/");
    sleep(1);
    get("shop", "/shop");
    sleep(1);
    get("product", PRODUCT);
    sleep(1);
    get("search", `/api/search?q=${["toilet", "tissue", "towel", "napkin"][__ITER % 4]}`);
    sleep(1);
  });
}

export function handleSummary(data) {
  const m = data.metrics;
  const line = (label, metric) =>
    metric ? `${label.padEnd(10)} avg ${metric.values.avg.toFixed(0)} ms | p95 ${metric.values["p(95)"].toFixed(0)} ms | max ${metric.values.max.toFixed(0)} ms` : "";
  const text = [
    `k6 step: ${VUS} virtual users, hold ${HOLD}, target ${BASE}`,
    `requests ${m.http_reqs.values.count} (${m.http_reqs.values.rate.toFixed(1)}/s) | failed ${(m.http_req_failed.values.rate * 100).toFixed(2)}% | server errors ${((m.server_errors?.values.rate ?? 0) * 100).toFixed(2)}%`,
    line("all", m.http_req_duration),
    line("home", m.t_home),
    line("shop", m.t_shop),
    line("product", m.t_product),
    line("search", m.t_search),
    "",
  ].join("\n");
  return { stdout: text, [`testing/reports/performance/k6-${VUS}vus.json`]: JSON.stringify(data, null, 1) };
}
