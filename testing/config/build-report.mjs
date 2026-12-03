// Builds the local testing dashboard from whatever reports exist.
//   npm run report        -> testing/reports/final/index.html, bugs.csv, and one findings.md per area
//
// Two sources:
//   1. testing/bug-register.json   findings kept by hand (status is edited here: open / fixed / wontfix)
//   2. testing/reports/**          output of the tools; problems found there are added as AUTO-… items
// Nothing is uploaded anywhere; the dashboard is a plain file you open in a browser.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const R = join(ROOT, "testing", "reports");
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null);
const json = (path) => {
  try {
    return JSON.parse(read(path) ?? "null");
  } catch {
    return null;
  }
};
const esc = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const SEVERITY = ["Critical", "High", "Medium", "Low", "Info"];

/**
 * A short, readable title for a finding.
 * The words inside `backticks` are kept (only the backticks go) so the title never
 * reads like a broken sentence, empty brackets are dropped, and a title that is too
 * long is cut on a word boundary instead of mid-word.
 */
const titleOf = (text) => {
  // Drop the leading file references and the connectors between them: they belong in "where".
  let rest = String(text ?? "").trim();
  for (let guard = 0; guard < 6; guard++) {
    const before = rest;
    rest = rest
      .replace(/^`[^`]+`/, "")
      .replace(/^[\s,:;+&]+/, "")
      .replace(/^(vs\.?|versus)\s+/i, "");
    if (rest === before) break;
  }
  const clean = rest
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s*\(\s*needs (a )?runtime check\s*\)/i, "")
    .replace(/\(\s*(,\s*)*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  // Stop at the first full stop or semicolon, whichever comes first, so the title stays one idea.
  // A stop inside a quoted phrase is ignored: "Product added. It is live" is one message.
  const insideQuotes = (index) => (clean.slice(0, index).match(/"/g) ?? []).length % 2 === 1;
  const stops = [];
  const semi = clean.indexOf("; ");
  if (semi > 0 && !insideQuotes(semi)) stops.push(semi);
  const sentence = clean.search(/\.\s+(?=[A-Z0-9/])/);
  if (sentence > 0 && !insideQuotes(sentence)) stops.push(sentence);
  const one = stops.length ? clean.slice(0, Math.min(...stops)).replace(/[.,;:\s]+$/, "") : clean;
  const cut = one.length > 140 ? `${one.slice(0, 139).replace(/\s+\S*$/, "")}…` : one;
  return cut.replace(/^./, (c) => c.toUpperCase());
};

// ---------- 1. hand-kept register (created once from HANDOFF.md) ----------
const REGISTER = join(ROOT, "testing", "bug-register.json");
if (!existsSync(REGISTER)) {
  const handoff = read(join(ROOT, "testing", "HANDOFF.md")) ?? "";
  const section = handoff.slice(handoff.indexOf("## Findings from reading the code"), handoff.indexOf("## Could not be checked"));
  const areaOf = { "Money, orders, payment": "functional", "Sign-in and passwords": "functional", "Access control and hardening": "security", "Forms and admin behaviour": "functional", "Wording and content": "ui" };
  const sev = { C: "Critical", H: "High", M: "Medium", L: "Low" };
  const bugs = [];
  let heading = "";
  for (const block of section.split(/\n(?=- |### )/)) {
    const text = block.replace(/\s+/g, " ").trim();
    if (text.startsWith("### ")) heading = text.slice(4).split(" - ")[0].trim();
    const match = /^- ([CHML]) (.*)$/.exec(text);
    if (!match) continue;
    const body = match[2];
    const codeSpans = [...body.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    const where = codeSpans.filter((s) => /[./]/.test(s)).slice(0, 3).join(", ") || codeSpans.slice(0, 2).join(", ");
    const [problem, fix] = body.split(/ Fix: /);
    bugs.push({
      id: `BUG-${String(bugs.length + 1).padStart(3, "0")}`,
      title: titleOf(problem),
      severity: sev[match[1]],
      area: areaOf[heading] ?? "functional",
      feature: heading,
      where,
      description: problem.trim(),
      suggestedFix: fix?.trim() ?? "",
      evidence: "Code review (read-only)",
      verification: /needs runtime check|check Supabase/i.test(body) ? "Needs a runtime check" : "Confirmed by reading the code; not yet reproduced in the browser",
      status: "open",
      found: "2026-12-01",
    });
  }
  writeFileSync(REGISTER, JSON.stringify(bugs, null, 1) + "\n");
  console.log(`Created testing/bug-register.json with ${bugs.length} findings from HANDOFF.md`);
}
const register = json(REGISTER) ?? [];
// Keep every title readable, whether the register was created here or edited by hand.
for (const bug of register) if (bug.description) bug.title = titleOf(bug.description);

// ---------- 2. tool reports ----------
const auto = [];
const add = (id, severity, area, title, where, description, evidence) =>
  auto.push({ id: `AUTO-${id}`, title, severity, area, feature: "Automated check", where, description, suggestedFix: "", evidence, verification: "Found by a tool run", status: "open", found: new Date().toISOString().slice(0, 10) });
const tools = []; // one row per tool for the summary table
const tool = (name, status, detail) => tools.push({ name, status, detail });

// Playwright cross-browser results
const pw = json(join(R, "functional", "playwright-results.json"));
const tests = { passed: 0, failed: 0, skipped: 0, list: [] };
if (pw) {
  const walk = (suite, file) => {
    for (const spec of suite.specs ?? [])
      for (const t of spec.tests ?? []) {
        const result = t.results?.at(-1);
        const state = t.status === "skipped" ? "skipped" : result?.status === "passed" ? "passed" : "failed";
        tests[state]++;
        tests.list.push({ title: spec.title, project: t.projectName, state, file: file ?? suite.file, error: result?.error?.message?.split("\n")[0]?.slice(0, 240) ?? "" });
      }
    for (const child of suite.suites ?? []) walk(child, child.file ?? file);
  };
  for (const suite of pw.suites ?? []) walk(suite, suite.file);
  tool("Playwright (Edge, Firefox, WebKit; 4 screen sizes)", tests.failed ? "problems" : "pass", `${tests.passed} passed, ${tests.failed} failed, ${tests.skipped} skipped`);
  const failedByTitle = new Map();
  for (const t of tests.list.filter((x) => x.state === "failed")) failedByTitle.set(t.title, [...(failedByTitle.get(t.title) ?? []), t]);
  let n = 0;
  for (const [title, runs] of failedByTitle)
    add(`PW-${++n}`, "Medium", "functional", `Browser check failed: ${title}`, runs[0].file, `Failed in: ${runs.map((r) => r.project).join(", ")}. ${runs[0].error}`, "testing/reports/functional/playwright-results.json");
} else tool("Playwright cross-browser", "not run", "npm run test:browsers");

// Crawl reports
const crawlDir = join(R, "functional");
const crawls = existsSync(crawlDir) ? readdirSync(crawlDir).filter((f) => /^crawl-.*\.json$/.test(f)).map((f) => json(join(crawlDir, f))).filter(Boolean) : [];
const routes = new Set();
let pagesOpened = 0; // pages per browser run (a page can appear with a different query string)
const pageProblems = new Map(); // key -> { kind, path, detail, projects:Set }
for (const crawl of crawls) {
  pagesOpened = Math.max(pagesOpened, crawl.pages.length);
  for (const page of crawl.pages) {
    routes.add(page.path.split("?")[0]);
    const note = (kind, detail, severity, area) => {
      const key = `${kind}|${page.path}|${detail}`;
      const item = pageProblems.get(key) ?? { kind, path: page.path, detail, severity, area, projects: new Set() };
      item.projects.add(crawl.project);
      pageProblems.set(key, item);
    };
    // A Next.js asset name contains the build hash, so a page can ask for a file that a rebuild
    // has already replaced. That is a local build problem, not a fault in the shop, and it would
    // turn into fifty identical findings. Such entries are left out; the reason is on the dashboard.
    const buildArtifact = (text) => /\/_next\/static\//.test(text);
    const staleAsset = page.badResponses.some(buildArtifact) || page.failedRequests.some(buildArtifact);
    if (page.status === null || page.status >= 400) note("Page does not load", `status ${page.status}`, page.status >= 500 || page.status === null ? "High" : "Medium", "functional");
    for (const e of page.pageErrors) note("Script error", e, "High", "functional");
    for (const e of page.consoleErrors) {
      if (buildArtifact(e)) continue;
      // This message carries no address of its own; it is the same 404 as the response above.
      if (staleAsset && /failed to load resource/i.test(e)) continue;
      note("Console error", e, "Medium", "functional");
    }
    for (const e of page.badResponses) if (!buildArtifact(e)) note("Failed request", e, "Medium", "api");
    for (const e of page.failedRequests) if (!buildArtifact(e)) note("Request did not complete", e, "Low", "api");
    for (const e of page.brokenImages) if (!buildArtifact(e)) note("Broken image", e, "Medium", "ui");
    if (page.overflowPx > 2) note("Page scrolls sideways", `${page.overflowPx}px wider than the screen`, "Medium", "ui");
    if (!page.title) note("Missing page title", "", "Low", "ui");
    if (page.status === 200 && page.h1.length === 0) note("No main heading (h1)", "", "Low", "accessibility");
    if (page.imagesWithoutAlt) note("Images without alt text", `${page.imagesWithoutAlt} image(s)`, "Low", "accessibility");
    for (const e of page.unlabeledControls.filter((html) => !/aria-hidden="true"|tabindex="-1"/.test(html)).slice(0, 3)) note("Control without a name", e, "Medium", "accessibility");
    if (page.emptyLinks) note("Link that goes nowhere", `${page.emptyLinks} link(s) with no address`, "Low", "ui");
  }
  for (const dead of crawl.deadLinks) {
    const key = `Dead link||${dead}`;
    const item = pageProblems.get(key) ?? { kind: "Dead link", path: dead.split(" ")[1], detail: dead, severity: "Medium", area: "functional", projects: new Set() };
    item.projects.add(crawl.project);
    pageProblems.set(key, item);
  }
}
if (crawls.length) {
  // The same problem on many pages (a header control, say) becomes one item, not fifty.
  const grouped = new Map();
  for (const p of pageProblems.values()) {
    const key = `${p.kind}|${p.detail}`;
    const g = grouped.get(key) ?? { ...p, paths: new Set(), projects: new Set() };
    g.paths.add(p.path);
    for (const project of p.projects) g.projects.add(project);
    grouped.set(key, g);
  }
  let n = 0;
  for (const g of grouped.values()) {
    const paths = [...g.paths];
    add(`CRAWL-${++n}`, g.severity, g.area, `${g.kind}${g.detail ? `: ${g.detail.slice(0, 110)}` : ""}`, paths.slice(0, 4).join(", ") + (paths.length > 4 ? ` and ${paths.length - 4} more` : ""), `${g.kind} on ${paths.length} page(s), in ${[...g.projects].join(", ")}. ${g.detail}`, "testing/reports/functional/crawl-*.json");
  }
  tool("Page crawl", grouped.size ? "problems" : "pass", `${pagesOpened} pages (${routes.size} different routes) opened in ${crawls.length} browser/screen combinations, ${grouped.size} distinct problems`);
} else tool("Page crawl", "not run", "npm run test:browsers");

// axe-core
const axeDir = join(R, "accessibility");
const axeFiles = existsSync(axeDir) ? readdirSync(axeDir).filter((f) => /^axe-.*\.json$/.test(f)) : [];
const axe = new Map();
for (const f of axeFiles)
  for (const entry of json(join(axeDir, f)) ?? [])
    for (const v of entry.violations) {
      const item = axe.get(v.id) ?? { ...v, pages: new Set(), places: 0 };
      item.pages.add(entry.path);
      item.places += v.nodes;
      axe.set(v.id, item);
    }
if (axeFiles.length) {
  for (const v of axe.values())
    add(`AXE-${v.id}`, v.impact === "critical" ? "High" : v.impact === "serious" ? "Medium" : "Low", "accessibility", `Accessibility: ${v.help}`, [...v.pages].slice(0, 5).join(", "), `${v.places} place(s) on ${v.pages.size} page(s). Example: ${v.example ?? ""}`, "testing/reports/accessibility/axe-*.json");
  tool("axe-core accessibility", axe.size ? "problems" : "pass", `${axe.size} rule(s) broken`);
} else tool("axe-core accessibility", "not run", "npm run test:a11y");

// Lighthouse CI
const lhDir = join(R, "performance", "lighthouse");
const lhManifest = json(join(lhDir, "manifest.json")) ?? [];
const lighthouse = lhManifest.map((m) => ({ url: m.url.replace(/^https?:\/\/[^/]+/, "") || "/", ...Object.fromEntries(Object.entries(m.summary).map(([k, v]) => [k, Math.round(v * 100)])) }));
if (lighthouse.length) {
  for (const page of lighthouse) if (page.performance < 50) add(`LH-${page.url}`, "Medium", "performance", `Slow page (Lighthouse performance ${page.performance}/100): ${page.url}`, page.url, "Measured on this computer with phone emulation and slowed network; treat as a comparison, not an absolute.", "testing/reports/performance/lighthouse/");
  tool("Lighthouse CI", lighthouse.some((p) => p.performance < 50) ? "problems" : "pass", lighthouse.map((p) => `${p.url} perf ${p.performance}`).join(", "));
} else tool("Lighthouse CI", "not run", "npm run audit:lighthouse");

// k6
const perfDir = join(R, "performance");
const k6 = (existsSync(perfDir) ? readdirSync(perfDir) : []).filter((f) => /^k6-\d+vus\.json$/.test(f)).map((f) => {
  const m = json(join(perfDir, f)).metrics;
  // The number of users is the one after the dash: "k6-25vus.json" is 25 users, not the 6 in "k6".
  const users = Number(f.match(/k6-(\d+)vus/)[1]);
  return { users, file: f, requests: m.http_reqs.values.count, perSecond: m.http_reqs.values.rate, failed: m.http_req_failed.values.rate * 100, avg: m.http_req_duration.values.avg, p95: m.http_req_duration.values["p(95)"], max: m.http_req_duration.values.max };
}).sort((a, b) => a.users - b.users);
if (k6.length) {
  for (const step of k6) if (step.failed >= 1 || step.p95 > 3000) add(`K6-${step.users}`, "High", "performance", `Load step with ${step.users} users missed the target`, "localhost", `p95 ${step.p95.toFixed(0)} ms, failed ${step.failed.toFixed(2)}%`, `testing/reports/performance/${step.file}`);
  tool("k6 load steps", k6.some((s) => s.failed >= 1 || s.p95 > 3000) ? "problems" : "pass", k6.map((s) => `${s.users} users: p95 ${s.p95.toFixed(0)} ms, ${s.failed.toFixed(1)}% failed`).join("; "));
} else tool("k6 load steps", "not run", "npm run load:ramp");

// Static analysis
const S = join(R, "security");
const quality = json(join(S, "eslint-quality.json"));
if (quality) {
  const byRule = {};
  for (const f of quality) for (const m of f.messages) byRule[m.ruleId] = (byRule[m.ruleId] ?? 0) + 1;
  const total = Object.values(byRule).reduce((a, b) => a + b, 0);
  tool("Code quality rules (SonarJS + security, via ESLint)", total ? "info" : "pass", `${total} findings: ${Object.entries(byRule).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${v} ${k.replace("sonarjs/", "")}`).join(", ")}`);
  for (const rule of ["sonarjs/super-linear-regex", "security/detect-unsafe-regex", "sonarjs/cognitive-complexity"]) {
    const hits = quality.flatMap((f) => f.messages.filter((m) => m.ruleId === rule).map((m) => `${f.filePath.replace(/.*store[\\/]/, "").replace(/\\/g, "/")}:${m.line}`));
    if (hits.length) add(`LINT-${rule.split("/")[1]}`, rule.includes("regex") ? "Low" : "Info", "security", rule.includes("regex") ? "Regular expression that can be slow on crafted input" : "Function too complex to follow easily", hits.slice(0, 6).join(", "), `${hits.length} place(s) flagged by ${rule}.`, "testing/reports/security/eslint-quality.json");
  }
} else tool("Code quality rules", "not run", "npm run quality:lint");
const semgrep = json(join(S, "semgrep.json"));
tool("Semgrep", !semgrep ? "not run" : semgrep.results.length ? "problems" : "pass", semgrep ? `${semgrep.results.length} findings` : "npm run scan:semgrep");
for (const [i, f] of (semgrep?.results ?? []).entries()) add(`SEMGREP-${i + 1}`, f.extra.severity === "ERROR" ? "High" : "Medium", "security", `Semgrep: ${f.check_id.split(".").pop()}`, `${f.path}:${f.start.line}`, f.extra.message, "testing/reports/security/semgrep.json");
const leaks = [...(json(join(S, "gitleaks-git.json")) ?? []), ...(json(join(S, "gitleaks-src.json")) ?? [])];
tool("Gitleaks (secrets in code and history)", existsSync(join(S, "gitleaks-git.json")) ? (leaks.length ? "problems" : "pass") : "not run", `${leaks.length} secrets`);
for (const [i, l] of leaks.entries()) add(`SECRET-${i + 1}`, "Critical", "security", `Secret in the repository: ${l.RuleID}`, `${l.File}:${l.StartLine}`, l.Description, "testing/reports/security/gitleaks-*.json");
const trivy = json(join(S, "trivy.json"));
const trivyCount = (trivy?.Results ?? []).reduce((n, r) => n + (r.Vulnerabilities?.length ?? 0) + (r.Secrets?.length ?? 0) + (r.Misconfigurations?.length ?? 0), 0);
tool("Trivy (vulnerable packages, secrets, config)", !trivy ? "not run" : trivyCount ? "problems" : "pass", trivy ? `${trivyCount} findings` : "npm run scan:trivy");
const audit = json(join(ROOT, "testing", "logs", "npm-audit.log"));
if (audit) {
  const v = audit.metadata.vulnerabilities;
  tool("npm audit", v.total ? "problems" : "pass", `${v.critical} critical, ${v.high} high, ${v.moderate} moderate, ${v.low} low`);
  for (const [name, item] of Object.entries(audit.vulnerabilities))
    add(`NPM-${name}`, "Low", "security", `Vulnerable package in the development tools: ${name} (${item.severity})`, "package-lock.json", `${item.via.map((x) => (typeof x === "string" ? x : x.title)).join("; ")}. Used by developer tools only, not shipped to shoppers. Run \`npm audit fix\`.`, "testing/logs/npm-audit.log");
}
const zap = read(join(S, "zap-passive.html"));
if (zap) {
  const rows = [...zap.matchAll(/<tr>\s*<td><a href="#\d+">([^<]+)<\/a><\/td>\s*<td[^>]*class="risk-(\d)"[^>]*>([^<]+)<\/td>\s*<td[^>]*>(\d+)<\/td>/g)];
  tool("OWASP ZAP passive scan", rows.some((r) => Number(r[2]) >= 2) ? "problems" : "pass", rows.map((r) => `${r[3].trim()}: ${r[1].trim()}`).join("; ") || "no alerts");
  for (const r of rows) add(`ZAP-${r[1].trim().replace(/\W+/g, "-")}`, ["Info", "Low", "Medium", "High"][Number(r[2])] ?? "Info", "security", `ZAP: ${r[1].trim()}`, "site-wide", `${r[4]} place(s). See the ZAP report for the pages and the explanation.`, "testing/reports/security/zap-passive.html");
} else tool("OWASP ZAP passive scan", "not run", "npm run scan:zap");
const coverage = read(join(ROOT, "testing", "logs", "unit-coverage.log"));
const unit = coverage?.match(/Tests\s+(\d+) passed/);
const cover = coverage?.match(/All files\s+\|\s+([\d.]+)\s+\|\s+([\d.]+)\s+\|\s+([\d.]+)\s+\|\s+([\d.]+)/);
tool("Unit and component tests (Vitest)", unit ? "pass" : "not run", unit ? `${unit[1]} passed; coverage of src/lib: ${cover?.[4] ?? "?"}% lines` : "npm run test:coverage");
const backstop = json(join(R, "backstop", "bitmaps_test", readdirSync(join(R, "backstop", "bitmaps_test"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().at(-1) ?? "x", "report.json").replace(/\\x\\report/, "\\report"));
if (backstop) {
  const failed = backstop.tests.filter((t) => t.status !== "pass");
  tool("BackstopJS visual comparison", failed.length ? "problems" : "pass", `${backstop.tests.length - failed.length} of ${backstop.tests.length} screens match the saved pictures`);
  for (const t of failed) add(`VISUAL-${t.pair.label}-${t.pair.viewportLabel}`, "Low", "visual", `Screen looks different from the saved picture: ${t.pair.label} (${t.pair.viewportLabel})`, t.pair.url, `Difference ${t.pair.diff?.misMatchPercentage ?? "?"}%. Either a real change or content that moved; look at the picture.`, "testing/reports/backstop/html_report/index.html");
} else tool("BackstopJS visual comparison", "not run", "npm run visual:test");

// SonarQube (numbers saved from the local server by the last scan)
const sonar = json(join(S, "sonar", "measures.json"))?.component?.measures;
if (sonar) {
  const m = Object.fromEntries(sonar.map((x) => [x.metric, x.value]));
  tool("SonarQube (local server)", Number(m.bugs) + Number(m.vulnerabilities) ? "problems" : "pass", `${m.bugs} bugs, ${m.vulnerabilities} vulnerabilities, ${m.code_smells} code smells, ${m.duplicated_lines_density}% duplicated, ${m.ncloc} lines`);
  for (const [i, issue] of (json(join(S, "sonar", "smell-list.json"))?.issues ?? []).entries())
    add(`SONAR-${i + 1}`, issue.component.includes("e2e/") ? "Info" : "Low", "security", `SonarQube: ${issue.message.slice(0, 110)}`, `${issue.component.replace("household-store:", "")}:${issue.line ?? ""}`, `${issue.rule}. ${issue.message}`, "http://127.0.0.1:9000/dashboard?id=household-store");
} else tool("SonarQube (local server)", "not run", "npm run scan:sonar");

// Pa11y (a second accessibility engine)
const pa11yFiles = axeFiles.length || existsSync(axeDir) ? readdirSync(axeDir).filter((f) => /^pa11y-.*\.json$/.test(f)) : [];
if (pa11yFiles.length) {
  const kinds = new Map();
  for (const f of pa11yFiles)
    for (const e of (json(join(axeDir, f)) ?? []).filter((x) => x.type === "error")) {
      const key = e.code.split(".").slice(3).join(".");
      const item = kinds.get(key) ?? { message: e.message, pages: new Set(), count: 0, example: e.selector };
      item.pages.add(f.replace(/^pa11y-|\.json$/g, ""));
      item.count++;
      kinds.set(key, item);
    }
  for (const [code, k] of kinds) add(`PA11Y-${code}`, "Low", "accessibility", `Accessibility (Pa11y): ${k.message.split(". ")[0].slice(0, 120)}`, [...k.pages].join(", "), `${k.count} place(s). ${k.message} Example: ${k.example}`, "testing/reports/accessibility/pa11y-*.json");
  tool("Pa11y accessibility", kinds.size ? "problems" : "pass", `${pa11yFiles.length} pages, ${kinds.size} kind(s) of error`);
} else tool("Pa11y accessibility", "not run", "npm run audit:pa11y");

// Cypress and autocannon (read from the last logs)
const cypress = read(join(ROOT, "testing", "logs", "cypress.log"))?.match(/Passing:\s+(\d+)[\s\S]*?Failing:\s+(\d+)/);
tool("Cypress smoke test", !cypress ? "not run" : Number(cypress[2]) ? "problems" : "pass", cypress ? `${cypress[1]} passed, ${cypress[2]} failed` : "npm run test:cypress");
const cannon = read(join(ROOT, "testing", "logs", "autocannon.log"))?.match(/(\d+k?) requests in ([\d.]+)s/);
tool("autocannon (home page, 10 connections)", cannon ? "info" : "not run", cannon ? `${cannon[1]} requests in ${cannon[2]} s` : "npm run load:autocannon");

// ---------- 3. write everything ----------
const all = [...register, ...auto].sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity));
const open = all.filter((b) => b.status === "open");
const count = (list, severity) => list.filter((b) => b.severity === severity).length;
const FINAL = join(R, "final");
mkdirSync(FINAL, { recursive: true });
writeFileSync(join(FINAL, "bugs.json"), JSON.stringify(all, null, 1));
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
writeFileSync(join(FINAL, "bugs.csv"), ["id,severity,status,area,feature,title,where,description,suggestedFix,evidence,verification,found", ...all.map((b) => [b.id, b.severity, b.status, b.area, b.feature, b.title, b.where, b.description, b.suggestedFix, b.evidence, b.verification, b.found].map(csvCell).join(","))].join("\n"));

const AREAS = { functional: "Functional bugs", ui: "UI, wording and responsive", api: "API and database", security: "Security", performance: "Performance", accessibility: "Accessibility", visual: "Visual regression" };
for (const [area, label] of Object.entries(AREAS)) {
  const list = all.filter((b) => b.area === area);
  mkdirSync(join(R, area), { recursive: true });
  writeFileSync(join(R, area, "findings.md"), `# ${label}\n\n${list.length} item(s). Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")}.\n\n` + list.map((b) => `## ${b.id} [${b.severity}] ${b.title}\n\n- Status: ${b.status}\n- Where: ${b.where || "-"}\n- What: ${b.description}\n- Suggested fix: ${b.suggestedFix || "-"}\n- Evidence: ${b.evidence}\n- Verification: ${b.verification}\n`).join("\n"));
}
writeFileSync(join(FINAL, "fixed-and-unresolved.md"), `# Fixed and unresolved\n\nFixed: ${all.filter((b) => b.status === "fixed").length}\nUnresolved: ${open.length}\n\n` + ["fixed", "open", "wontfix"].map((s) => `## ${s}\n\n${all.filter((b) => b.status === s).map((b) => `- ${b.id} [${b.severity}] ${b.title}`).join("\n") || "- none"}\n`).join("\n"));

const badge = (s) => `<span class="sev ${s}">${s}</span>`;
const statusBadge = (s) => `<span class="st ${s.replace(/\s/g, "")}">${s}</span>`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Household Store: testing dashboard</title><style>
:root{--ink:#0f1e3c;--muted:#5d6b85;--line:#dbe4f1;--bg:#f6f8fc;--blue:#0b5ed7}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 "Segoe UI",system-ui,sans-serif;color:#33425e;background:var(--bg)}
main{max-width:1180px;margin:0 auto;padding:24px 16px 64px}h1,h2{color:var(--ink);margin:0}h1{font-size:28px}h2{font-size:20px;margin:36px 0 12px}
.muted{color:var(--muted)}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:18px}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}.card b{display:block;font-size:26px;color:var(--ink);font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;font-size:14px}
th,td{text-align:left;padding:9px 11px;border-bottom:1px solid var(--line);vertical-align:top}th{background:#eef4ff;color:var(--ink);font-size:13px}
.wrap{overflow-x:auto}.sev,.st{display:inline-block;padding:1px 9px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap}
.Critical{background:#fde0dd;color:#9f1a10}.High{background:#fdecea;color:#c8291c}.Medium{background:#fff3d6;color:#8a4f00}.Low{background:#e7eefb;color:#2a4e96}.Info{background:#eef0f4;color:#5d6b85}
.pass{background:#e3f6ee;color:#0b6e4d}.problems{background:#fdecea;color:#c8291c}.notrun{background:#eef0f4;color:#5d6b85}.info{background:#e7eefb;color:#2a4e96}
.open{background:#fff3d6;color:#8a4f00}.fixed{background:#e3f6ee;color:#0b6e4d}.wontfix{background:#eef0f4;color:#5d6b85}
input,select{font:inherit;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:#fff}.bar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
td small{color:var(--muted);display:block;margin-top:3px}code{font:13px Consolas,monospace}
</style></head><body><main>
<h1>Household Store: testing dashboard</h1>
<p class="muted">Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC on this computer. Read-only audit of the local production build. Signed-in pages (account, checkout, admin) are covered by code review only until the owner approves tests that write to the database.</p>
<div class="cards">
<div class="card"><b>${pagesOpened || "-"}</b>pages opened per browser run</div>
<div class="card"><b>${routes.size || "-"}</b>different routes found</div>
<div class="card"><b>${crawls.length || "-"}</b>browser and screen sizes crawled</div>
<div class="card"><b>${tests.passed + tests.failed + tests.skipped || "-"}</b>browser interaction checks run</div>
<div class="card"><b>${tests.passed}</b>passed</div><div class="card"><b>${tests.failed}</b>failed</div><div class="card"><b>${tests.skipped}</b>skipped</div>
<div class="card"><b>${count(open, "Critical")}</b>critical, open</div><div class="card"><b>${count(open, "High")}</b>high, open</div><div class="card"><b>${count(open, "Medium")}</b>medium, open</div><div class="card"><b>${count(open, "Low") + count(open, "Info")}</b>low / info, open</div>
<div class="card"><b>${all.filter((b) => b.status === "fixed").length}</b>fixed</div><div class="card"><b>${cover?.[4] ?? "-"}%</b>unit-test line coverage (src/lib)</div>
</div>
<h2>Tools</h2><div class="wrap"><table><tr><th>Tool</th><th>Result</th><th>Detail</th></tr>${tools.map((t) => `<tr><td>${esc(t.name)}</td><td><span class="st ${t.status.replace(/\s/g, "")}">${t.status}</span></td><td>${esc(t.detail)}</td></tr>`).join("")}</table></div>
${lighthouse.length ? `<h2>Lighthouse (phone emulation)</h2><div class="wrap"><table><tr><th>Page</th><th>Performance</th><th>Accessibility</th><th>Best practices</th><th>SEO</th></tr>${lighthouse.map((p) => `<tr><td>${esc(p.url)}</td><td>${p.performance}</td><td>${p.accessibility}</td><td>${p["best-practices"]}</td><td>${p.seo}</td></tr>`).join("")}</table></div>` : ""}
${k6.length ? `<h2>Load steps (k6, local site)</h2><div class="wrap"><table><tr><th>Virtual users</th><th>Requests</th><th>Per second</th><th>Average</th><th>95% within</th><th>Slowest</th><th>Failed</th></tr>${k6.map((s) => `<tr><td>${s.users}</td><td>${s.requests}</td><td>${s.perSecond.toFixed(1)}</td><td>${s.avg.toFixed(0)} ms</td><td>${s.p95.toFixed(0)} ms</td><td>${s.max.toFixed(0)} ms</td><td>${s.failed.toFixed(2)}%</td></tr>`).join("")}</table></div>` : ""}
<h2>Findings (${all.length})</h2>
<div class="bar"><input id="q" placeholder="Search" aria-label="Search findings"><select id="sev" aria-label="Severity"><option value="">All severities</option>${SEVERITY.map((s) => `<option>${s}</option>`).join("")}</select><select id="area" aria-label="Area"><option value="">All areas</option>${Object.entries(AREAS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select><select id="status" aria-label="Status"><option value="">Any status</option><option>open</option><option>fixed</option><option>wontfix</option></select></div>
<div class="wrap"><table id="bugs"><tr><th>ID</th><th>Severity</th><th>Status</th><th>Finding</th><th>Where</th><th>Suggested fix</th></tr>
${all.map((b) => `<tr data-sev="${b.severity}" data-area="${b.area}" data-status="${b.status}"><td><code>${b.id}</code></td><td>${badge(b.severity)}</td><td>${statusBadge(b.status)}</td><td><b>${esc(b.title)}</b><small>${esc(b.description)}</small><small>${esc(AREAS[b.area])} · ${esc(b.verification)}</small></td><td><code>${esc(b.where || "not set")}</code></td><td>${esc(b.suggestedFix)}</td></tr>`).join("\n")}
</table></div>
<h2>Not covered yet</h2><ul><li>Signed-in flows in the browser (register, checkout, pay in test mode, cancel, account, admin): they write to the live database and need the owner's approval.</li><li>Real phones and real Safari: only emulation was used (BrowserStack is prepared, not connected).</li><li>Usability with real people (Maze is prepared, not started).</li><li>Load above 25 users.</li><li>Supabase dashboard settings (email confirmation, password rules, email templates).</li><li>Static-asset 404s (<code>/_next/static/…</code>) are left out of this report on purpose: the asset name carries the build hash, so a second <code>next build</code> (or a <code>next dev</code> server sharing the same <code>.next</code> folder) makes the running server ask for a file it no longer has. On a clean build every asset a page asks for answers 200.</li><li>BUG-012, BUG-013, BUG-014 and BUG-019: unverified changes for the sign-in messages are sitting in the working tree, made while these checks were running. They stay marked <em>open</em> until that code is tested.</li></ul>
</main><script>
const rows=[...document.querySelectorAll("#bugs tr[data-sev]")],q=document.getElementById("q"),sev=document.getElementById("sev"),area=document.getElementById("area"),st=document.getElementById("status");
function apply(){const t=q.value.toLowerCase();for(const r of rows)r.hidden=!!((sev.value&&r.dataset.sev!==sev.value)||(area.value&&r.dataset.area!==area.value)||(st.value&&r.dataset.status!==st.value)||(t&&!r.textContent.toLowerCase().includes(t)))}
for(const el of [q,sev,area,st])el.addEventListener("input",apply);
</script></body></html>`;
writeFileSync(join(FINAL, "index.html"), html);
console.log(`Dashboard: testing/reports/final/index.html  (${all.length} findings: ${SEVERITY.map((s) => `${count(all, s)} ${s}`).join(", ")})`);
