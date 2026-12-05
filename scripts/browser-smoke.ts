import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium, request, type Browser } from "@playwright/test";
import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db";
import AlertRule from "../src/lib/models/AlertRule";
import Dashboard from "../src/lib/models/Dashboard";
import InvestigationCase from "../src/lib/models/InvestigationCase";
import SavedSearch from "../src/lib/models/SavedSearch";

const baseURL = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4046";
const smokeId = Date.now().toString(36);
const searchName = `Browser smoke search ${smokeId}`;
const alertName = `Browser smoke alert ${smokeId}`;
const caseName = `Browser smoke case ${smokeId}`;
const dashboardName = `Browser smoke dashboard ${smokeId}`;
const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";

async function runSmoke() {
  let browser: Browser | undefined;
  const api = await request.newContext({ baseURL });
  try {
  const health = await api.get("/api/health");
  assert.equal(health.status(), 200, "health route should be available");

  for (const route of ["/api/events", "/api/saved-searches", "/api/dashboards", "/api/alerts", "/api/cases"]) {
    const response = await api.get(route);
    assert.equal(response.status(), 200, `${route} should return HTTP 200`);
  }

  const search = await api.get("/api/events", {
    params: { query: 'severity="error" AND index="security"', timeRange: "24h" },
  });
  assert.equal(search.status(), 200, "allow-listed event search should succeed");
  const searchPayload = await search.json() as { events: { eventId: string }[]; total: number };
  assert.ok(searchPayload.total > 0, "safe event search should return fixture rows");

  const detail = await api.get(`/api/events/${searchPayload.events[0].eventId}`);
  assert.equal(detail.status(), 200, "event detail route should succeed");

  const rejectedSearch = await api.get("/api/events", { params: { query: '| delete *' } });
  assert.equal(rejectedSearch.status(), 400, "arbitrary SPL-like input should be rejected");

  browser = await chromium.launch({
    headless: true,
    ...(existsSync(chromePath) ? { executablePath: chromePath } : {}),
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const pageResponse = await page.goto(baseURL, { waitUntil: "networkidle" });
  assert.equal(pageResponse?.status(), 200, "workspace should render");
  await page.getByRole("heading", { name: "Security event explorer" }).waitFor();

  const queryInput = page.getByRole("textbox", { name: "Search query" });
  await queryInput.fill('severity="error" AND index="security"');
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const matchingEvent = page.getByRole("button", { name: /Open error event on auth-01\.prod/ }).first();
  await matchingEvent.waitFor();
  await matchingEvent.click();
  await page.getByText("Event fields", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Open investigation" }).click();
  await page.getByLabel("Case title").fill(caseName);
  await page.getByLabel("Summary").fill("Automated browser smoke case linked to a synthetic event.");
  await page.getByLabel("Assignee").fill("Unassigned");
  await page.getByRole("button", { name: "Open case", exact: true }).click();
  await page.getByText("Investigation case opened and saved locally.").waitFor();

  await page.getByRole("button", { name: "Save search", exact: true }).click();
  await page.getByLabel("Search name").fill(searchName);
  await page.getByRole("button", { name: "Save search", exact: true }).last().click();
  await page.getByText("Saved search added to this local workspace.").waitFor();

  await page.getByRole("button", { name: /^Dashboards/ }).click();
  await page.getByRole("heading", { name: "Dashboards" }).waitFor();
  await page.getByRole("button", { name: "New dashboard" }).click();
  await page.getByLabel("Dashboard name").fill(dashboardName);
  await page.getByLabel("Description").fill("Automated browser smoke dashboard.");
  await page.getByLabel("Panel title").fill("Smoke event panel");
  await page.getByLabel("Event filter").fill('severity="error"');
  await page.getByRole("button", { name: "Save dashboard" }).click();
  await page.getByText("Smoke event panel", { exact: true }).waitFor();

  await page.getByRole("button", { name: /^Alerts/ }).click();
  await page.getByRole("heading", { name: "Alert rules" }).waitFor();
  await page.locator(".heading-actions").getByRole("button", { name: "Create alert" }).click();
  await page.getByLabel("Rule name").fill(alertName);
  await page.getByLabel("Restricted search query").fill('severity="error"');
  await page.getByRole("button", { name: "Create rule" }).click();
  await page.getByRole("heading", { name: alertName }).waitFor();
  await page.getByRole("button", { name: `Pause ${alertName}` }).click();
  const smokeAlertCard = page.locator(".alert-card").filter({ has: page.getByRole("heading", { name: alertName }) });
  await smokeAlertCard.getByText("Paused", { exact: true }).waitFor();

  await page.getByRole("button", { name: /^Notable findings/ }).click();
  await page.getByRole("heading", { name: "Notable findings & cases" }).waitFor();
  await page.getByRole("heading", { name: caseName }).waitFor();
  await page.getByRole("button", { name: /^Dashboards/ }).click();
  await page.getByRole("heading", { name: "Dashboards" }).waitFor();
  await page.getByText("Smoke event panel", { exact: true }).waitFor();
  await page.getByRole("button", { name: /^Notable findings/ }).click();
  await page.getByRole("heading", { name: caseName }).waitFor();
  const assigneeInput = page.getByLabel(`Assignee for ${caseName}`);
  await assigneeInput.fill("Smoke Analyst");
  await assigneeInput.press("Tab");
  await page.getByLabel(`Status for ${caseName}`).selectOption("closed");
  await page.getByText("closed", { exact: true }).waitFor();

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Notable findings/ }).click();
  await page.getByRole("heading", { name: caseName }).waitFor();
  await page.getByLabel(`Status for ${caseName}`).waitFor();
  await page.getByRole("button", { name: /^Search history/ }).click();
  await page.getByRole("heading", { name: "Search history" }).waitFor();
  await page.getByText(searchName, { exact: true }).waitFor();
  await page.getByRole("button", { name: /^Alerts/ }).click();
  await page.getByRole("heading", { name: alertName }).waitFor();
  await smokeAlertCard.getByText("Paused", { exact: true }).waitFor();

  await context.close();
  console.log("Browser smoke passed: routes, safe search, event detail, saved search, dashboard panels, alert pause, case assignment/close, and reload persistence.");
  } finally {
    await browser?.close();
    await api.dispose();
    try {
      await connectToDatabase();
      await Promise.all([
        SavedSearch.deleteOne({ name: searchName, seedKey: { $exists: false } }),
        AlertRule.deleteOne({ name: alertName, seedKey: { $exists: false } }),
        Dashboard.deleteOne({ title: dashboardName, seedKey: { $exists: false } }),
        InvestigationCase.deleteOne({ title: caseName, seedKey: { $exists: false } }),
      ]);
    } finally {
      await mongoose.disconnect();
    }
  }
}

void runSmoke().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
