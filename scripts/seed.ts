import { connectToDatabase } from "../src/lib/db";
import AlertRule from "../src/lib/models/AlertRule";
import Dashboard from "../src/lib/models/Dashboard";
import IndexedEvent from "../src/lib/models/IndexedEvent";
import InvestigationCase from "../src/lib/models/InvestigationCase";
import SavedSearch from "../src/lib/models/SavedSearch";
import { fixtureVersion, getFixtureEvents } from "../src/fixtures/v1/events";

async function seed() {
  await connectToDatabase();
  const events = getFixtureEvents();

  await IndexedEvent.bulkWrite(
    events.map((event) => ({
      updateOne: {
        filter: { eventId: event.id },
        update: {
          $set: {
            eventId: event.id,
            fixtureVersion,
            timestamp: event.timestamp,
            index: event.index,
            sourcetype: event.sourcetype,
            source: event.source,
            host: event.host,
            severity: event.severity,
            message: event.message,
            fields: event.fields,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );

  await Promise.all([
    SavedSearch.updateOne(
      { seedKey: "failed-auth-attempts" },
      { $setOnInsert: { seedKey: "failed-auth-attempts", name: "Failed authentication attempts", query: 'action="login_failed" AND index="security"', timeRange: "24h", index: "security" } },
      { upsert: true },
    ),
    SavedSearch.updateOne(
      { seedKey: "high-risk-events" },
      { $setOnInsert: { seedKey: "high-risk-events", name: "High risk security events", query: 'risk_score>=70 AND severity!="info"', timeRange: "7d", index: "*" } },
      { upsert: true },
    ),
    SavedSearch.updateOne(
      { seedKey: "web-errors" },
      { $setOnInsert: { seedKey: "web-errors", name: "Web service errors", query: 'status_code>=500', timeRange: "24h", index: "web" } },
      { upsert: true },
    ),
    Dashboard.updateOne(
      { seedKey: "security-overview" },
      {
        $setOnInsert: {
          seedKey: "security-overview",
          title: "Security overview",
          description: "Synthetic activity across authentication, network, and endpoint telemetry.",
          panels: [
            { panelId: "panel-event-volume", title: "Security event volume", visualization: "stat", query: 'index="security"' },
            { panelId: "panel-critical", title: "Critical findings", visualization: "stat", query: 'severity="critical"' },
            { panelId: "panel-risk", title: "High-risk activity", visualization: "bar", query: "risk_score>=70" },
            { panelId: "panel-auth", title: "Authentication activity", visualization: "line", query: 'sourcetype="auth.log"' },
          ],
        },
      },
      { upsert: true },
    ),
    Dashboard.updateOne(
      { seedKey: "web-reliability" },
      {
        $setOnInsert: {
          seedKey: "web-reliability",
          title: "Web reliability",
          description: "Request health and response patterns from synthetic edge logs.",
          panels: [
            { panelId: "panel-web-errors", title: "5xx responses", visualization: "stat", query: 'status_code>=500' },
            { panelId: "panel-edge-traffic", title: "Edge requests", visualization: "table", query: 'sourcetype="nginx:access"' },
          ],
        },
      },
      { upsert: true },
    ),
    AlertRule.updateOne(
      { seedKey: "privileged-auth-burst" },
      {
        $setOnInsert: {
          seedKey: "privileged-auth-burst",
          name: "Privileged authentication burst",
          query: 'severity="error" AND action="login_failed"',
          severity: "critical",
          threshold: 1,
          enabled: true,
          lastTriggeredAt: new Date(Date.now() - 3 * 60_000),
        },
      },
      { upsert: true },
    ),
    AlertRule.updateOne(
      { seedKey: "high-risk-score" },
      {
        $setOnInsert: {
          seedKey: "high-risk-score",
          name: "High risk score observed",
          query: "risk_score>=85",
          severity: "critical",
          threshold: 1,
          enabled: true,
          lastTriggeredAt: new Date(Date.now() - 11 * 60_000),
        },
      },
      { upsert: true },
    ),
    AlertRule.updateOne(
      { seedKey: "web-upstream-error" },
      {
        $setOnInsert: {
          seedKey: "web-upstream-error",
          name: "Web upstream response errors",
          query: "status_code>=500",
          severity: "warning",
          threshold: 3,
          enabled: false,
          lastTriggeredAt: null,
        },
      },
      { upsert: true },
    ),
    InvestigationCase.updateOne(
      { seedKey: "case-auth-burst" },
      {
        $setOnInsert: {
          seedKey: "case-auth-burst",
          title: "Repeated authentication failures",
          description: "Review the clustered failed sign-in and SSH activity in the synthetic security stream.",
          severity: "critical",
          status: "in_progress",
          assignee: "A. Kim",
          eventIds: ["evt-001", "evt-019", "evt-033"],
        },
      },
      { upsert: true },
    ),
    InvestigationCase.updateOne(
      { seedKey: "case-egress-policy" },
      {
        $setOnInsert: {
          seedKey: "case-egress-policy",
          title: "Blocked outbound connection pattern",
          description: "Correlate the repeated egress policy blocks with the associated source host.",
          severity: "critical",
          status: "open",
          assignee: "Unassigned",
          eventIds: ["evt-004", "evt-026"],
        },
      },
      { upsert: true },
    ),
    InvestigationCase.updateOne(
      { seedKey: "case-workstation-alert" },
      {
        $setOnInsert: {
          seedKey: "case-workstation-alert",
          title: "Endpoint behavior review",
          description: "Triage the isolated synthetic endpoint detections and record an owner.",
          severity: "warning",
          status: "open",
          assignee: "R. Patel",
          eventIds: ["evt-008", "evt-015"],
        },
      },
      { upsert: true },
    ),
  ]);

  const counts = {
    events: await IndexedEvent.countDocuments(),
    savedSearches: await SavedSearch.countDocuments(),
    dashboards: await Dashboard.countDocuments(),
    alerts: await AlertRule.countDocuments(),
    cases: await InvestigationCase.countDocuments(),
  };
  console.log(`Seeded ${fixtureVersion} with upsert-only writes:`, counts);
  await (await import("mongoose")).default.disconnect();
}

seed().catch(async (error: unknown) => {
  console.error("Seed failed:", error);
  await (await import("mongoose")).default.disconnect();
  process.exitCode = 1;
});
