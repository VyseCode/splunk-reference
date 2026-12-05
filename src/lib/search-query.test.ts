import { describe, expect, it } from "vitest";
import { getFixtureEvents } from "@/fixtures/v1/events";
import { matchesSearchQuery, parseSearchQuery } from "@/lib/search-query";
import { eventSearchSchema } from "@/lib/schemas";
import type { EventRecord } from "@/lib/types";

describe("restricted event search language", () => {
  it("parses allow-listed fields joined with AND", () => {
    expect(parseSearchQuery('severity="error" AND risk_score>=70')).toEqual([
      { field: "severity", operator: "=", value: "error" },
      { field: "risk_score", operator: ">=", value: 70 },
    ]);
  });

  it("supports contains and boolean fields", () => {
    expect(parseSearchQuery('request_path contains "api" AND mfa=true')).toEqual([
      { field: "request_path", operator: "contains", value: "api" },
      { field: "mfa", operator: "=", value: true },
    ]);
  });

  it("rejects arbitrary SPL, OR expressions, and unknown fields", () => {
    for (const query of [
      '| search *',
      'severity="error" OR index="security"',
      'password="anything"',
      'risk_score>=70 | delete',
    ]) {
      expect(() => parseSearchQuery(query)).toThrow();
    }
  });

  it("rejects incompatible operators, unclosed strings, and excess clauses", () => {
    expect(() => parseSearchQuery('host>="api-01"')).toThrow(/operator/);
    expect(() => parseSearchQuery('host="unclosed')).toThrow(/quote/);
    expect(() => parseSearchQuery(Array(11).fill('index="security"').join(" AND "))).toThrow(/10 filters/);
  });

  it("matches synthetic events with case-insensitive text comparisons", () => {
    const fixture = getFixtureEvents()[0];
    const event: EventRecord = {
      eventId: fixture.id,
      timestamp: fixture.timestamp.toISOString(),
      index: fixture.index,
      sourcetype: fixture.sourcetype,
      source: fixture.source,
      host: fixture.host,
      severity: fixture.severity,
      message: fixture.message,
      fields: fixture.fields,
    };
    const clauses = parseSearchQuery('severity="ERROR" AND user contains "BACKUP" AND risk_score>=80');
    expect(matchesSearchQuery(event, clauses)).toBe(true);
    expect(matchesSearchQuery(event, parseSearchQuery('host="auth-02.prod"'))).toBe(false);
  });

  it("bounds and validates API search inputs", () => {
    expect(eventSearchSchema.parse({}).timeRange).toBe("24h");
    expect(() => eventSearchSchema.parse({ limit: 5000 })).toThrow();
    expect(() => eventSearchSchema.parse({ timeRange: "year" })).toThrow();
  });
});
