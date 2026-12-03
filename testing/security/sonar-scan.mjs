// Runs a SonarQube scan against the LOCAL server, reading the address and token from .env.sonar.local.
// Start the server first:  C:\Users\rosha\tools\sonar-start.cmd
// Run:                     npm run scan:sonar
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const FILE = ".env.sonar.local";
if (!existsSync(FILE)) {
  console.error(`${FILE} is missing. It holds SONAR_HOST_URL and SONAR_TOKEN for the local SonarQube server.`);
  process.exit(2);
}
const settings = Object.fromEntries(
  readFileSync(FILE, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
    .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()]),
);
const host = settings.SONAR_HOST_URL ?? "http://127.0.0.1:9000";

// Safety: this project's code must never be sent to a server outside this computer.
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(host)) {
  console.error(`Refusing to scan: ${host} is not this computer. Only a local SonarQube server is allowed.`);
  process.exit(2);
}

try {
  const status = await (await fetch(`${host}/api/system/status`)).json();
  if (status.status !== "UP") throw new Error(`server status is ${status.status}`);
} catch (error) {
  console.error(`The local SonarQube server is not running (${error.message}). Start it with C:\\Users\\rosha\\tools\\sonar-start.cmd`);
  process.exit(2);
}

const result = spawnSync("sonar-scanner-npm", [], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, SONAR_HOST_URL: host, SONAR_TOKEN: settings.SONAR_TOKEN ?? "", SONAR_SCANNER_SKIP_JRE_PROVISIONING: "" },
});
if (result.status === 0) console.log(`\nReport: ${host}/dashboard?id=household-store`);
process.exit(result.status ?? 1);
