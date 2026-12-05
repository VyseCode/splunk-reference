export const severityLevels = ["critical", "error", "warning", "info", "low"] as const;
export type Severity = (typeof severityLevels)[number];
export type FieldValue = string | number | boolean;

export type EventRecord = {
  eventId: string;
  timestamp: string;
  index: string;
  sourcetype: string;
  source: string;
  host: string;
  severity: Severity;
  message: string;
  fields: Record<string, FieldValue>;
};

export type SearchResult = {
  events: EventRecord[];
  total: number;
  facets: {
    indexes: { value: string; count: number }[];
    sourcetypes: { value: string; count: number }[];
    fields: { name: string; count: number; values: string[] }[];
  };
  elapsedMs: number;
};

export type DashboardPanel = {
  id: string;
  title: string;
  visualization: "stat" | "line" | "bar" | "table";
  query: string;
};

export type DashboardRecord = {
  _id: string;
  title: string;
  description: string;
  panels: DashboardPanel[];
  updatedAt: string;
};

export type SavedSearchRecord = {
  _id: string;
  name: string;
  query: string;
  timeRange: string;
  index: string;
  createdAt: string;
};

export type AlertRuleRecord = {
  _id: string;
  name: string;
  query: string;
  severity: Severity;
  threshold: number;
  enabled: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
};

export type InvestigationCaseRecord = {
  _id: string;
  title: string;
  description: string;
  severity: Severity;
  status: "open" | "in_progress" | "closed";
  assignee: string;
  eventIds: string[];
  createdAt: string;
  updatedAt: string;
};
