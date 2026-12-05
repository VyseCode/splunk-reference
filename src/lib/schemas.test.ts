import { describe, expect, it } from "vitest";
import {
  alertInputSchema,
  caseInputSchema,
  dashboardInputSchema,
  savedSearchInputSchema,
} from "@/lib/schemas";

describe("API validation schemas", () => {
  it("accepts bounded saved searches and rejects unrecognized keys", () => {
    expect(savedSearchInputSchema.parse({ name: "Failed logins", query: 'severity="error"' }).timeRange).toBe("24h");
    expect(() => savedSearchInputSchema.parse({ name: "Bad input", query: "", shell: "echo unsafe" })).toThrow();
  });

  it("bounds dashboard panels and panel types", () => {
    const dashboard = dashboardInputSchema.parse({
      title: "Security signals",
      panels: [{ title: "Critical events", visualization: "stat", query: 'severity="critical"' }],
    });
    expect(dashboard.panels).toHaveLength(1);
    expect(() => dashboardInputSchema.parse({
      title: "Unsupported",
      panels: [{ title: "Code", visualization: "script", query: "" }],
    })).toThrow();
  });

  it("requires a bounded alert name, safe severity enum, and finite threshold", () => {
    expect(alertInputSchema.parse({ name: "High risk", query: "risk_score>=90", severity: "critical" }).threshold).toBe(1);
    expect(() => alertInputSchema.parse({ name: "Bad alert", query: "", severity: "urgent", threshold: -1 })).toThrow();
  });

  it("limits case-linked events and rejects unsupported case fields", () => {
    const investigation = caseInputSchema.parse({ title: "Investigate event", eventIds: ["evt-001"] });
    expect(investigation.severity).toBe("warning");
    expect(investigation.assignee).toBe("Unassigned");
    expect(() => caseInputSchema.parse({ title: "Bad case", exec: "true" })).toThrow();
  });
});
