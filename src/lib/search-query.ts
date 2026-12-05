import type { EventRecord, FieldValue } from "@/lib/types";

export type QueryOperator = "=" | "!=" | ">" | ">=" | "<" | "<=" | "contains";
export type SearchClause = {
  field: string;
  operator: QueryOperator;
  value: FieldValue;
};

export class SearchQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SearchQueryError";
  }
}

function invalidQuery(message: string): never {
  throw new SearchQueryError(message);
}

const fieldTypes: Record<string, "string" | "number" | "boolean"> = {
  index: "string",
  sourcetype: "string",
  source: "string",
  host: "string",
  severity: "string",
  user: "string",
  src_ip: "string",
  dest_ip: "string",
  action: "string",
  request_path: "string",
  process: "string",
  parent_process: "string",
  role: "string",
  region: "string",
  resource: "string",
  query: "string",
  namespace: "string",
  pod: "string",
  mount: "string",
  metric: "string",
  path: "string",
  mfa: "boolean",
  status_code: "number",
  risk_score: "number",
  attempts: "number",
  requests_per_min: "number",
  duration_ms: "number",
  dest_port: "number",
  memory_mb: "number",
  restarts: "number",
  replicas: "number",
  percent_used: "number",
  files_rotated: "number",
  age_days: "number",
  wait_seconds: "number",
  cpu_percent: "number",
  lag_seconds: "number",
};

const conditionPattern =
  /^(index|sourcetype|source|host|severity|user|src_ip|dest_ip|action|request_path|process|parent_process|role|region|resource|query|namespace|pod|mount|metric|path|mfa|status_code|risk_score|attempts|requests_per_min|duration_ms|dest_port|memory_mb|restarts|replicas|percent_used|files_rotated|age_days|wait_seconds|cpu_percent|lag_seconds)\s*(contains|>=|<=|!=|=|>|<)\s*(?:"([^"\\\r\n]{1,120})"|'([^'\\\r\n]{1,120})'|(-?(?:\d+(?:\.\d+)?))|(true|false))$/i;

function splitAndClauses(query: string) {
  const clauses: string[] = [];
  let start = 0;
  let quote: "'" | '"' | null = null;

  for (let index = 0; index < query.length; index += 1) {
    const character = query[index];
    if (quote) {
      if (character === quote) quote = null;
      continue;
    }

    if (character === "'" || character === '"') {
      quote = character;
      continue;
    }

    if (
      query.slice(index, index + 5).toLowerCase() === " and " &&
      index > start
    ) {
      clauses.push(query.slice(start, index).trim());
      index += 4;
      start = index + 1;
    }
  }

  if (quote) invalidQuery("Unclosed quote in search query.");
  clauses.push(query.slice(start).trim());
  return clauses;
}

export function parseSearchQuery(query: string): SearchClause[] {
  if (query.length > 500) invalidQuery("Search query is limited to 500 characters.");
  const trimmed = query.trim();
  if (!trimmed) return [];

  const pieces = splitAndClauses(trimmed);
  if (pieces.some((piece) => !piece)) {
    invalidQuery("Join filters with AND and provide a value for each field.");
  }
  if (pieces.length > 10) invalidQuery("A search can contain at most 10 filters.");

  return pieces.map((piece) => {
    const match = conditionPattern.exec(piece);
    if (!match) {
      invalidQuery(
        'Use filters like severity="error" AND risk_score>=70. Only listed fields and operators are supported.',
      );
    }

    const field = match[1].toLowerCase();
    const operator = match[2].toLowerCase() as QueryOperator;
    const type = fieldTypes[field];
    const raw = match[3] ?? match[4] ?? match[5] ?? match[6];
    const value: FieldValue =
      type === "number" ? Number(raw) : type === "boolean" ? raw.toLowerCase() === "true" : raw;

    if (type === "number" && !Number.isFinite(value)) {
      invalidQuery(`The value for ${field} must be a finite number.`);
    }
    if (type === "number" && operator === "contains") {
      invalidQuery("The contains operator is only available for text fields.");
    }
    if (type === "string" && !["=", "!=", "contains"].includes(operator)) {
      invalidQuery(`The ${operator} operator is not available for text field ${field}.`);
    }
    if (type === "boolean" && !["=", "!="].includes(operator)) {
      invalidQuery(`Only = and != are available for boolean field ${field}.`);
    }

    return { field, operator, value };
  });
}

function fieldValue(event: EventRecord, field: string): FieldValue | undefined {
  if (field in event && field !== "fields") {
    return event[field as keyof Omit<EventRecord, "fields" | "timestamp" | "message">] as FieldValue;
  }
  return event.fields[field];
}

export function matchesSearchQuery(event: EventRecord, clauses: SearchClause[]) {
  return clauses.every(({ field, operator, value }) => {
    const actual = fieldValue(event, field);
    if (actual === undefined) return false;

    if (operator === "contains") {
      return String(actual).toLowerCase().includes(String(value).toLowerCase());
    }

    if (typeof value === "number" && typeof actual === "number") {
      if (operator === "=") return actual === value;
      if (operator === "!=") return actual !== value;
      if (operator === ">") return actual > value;
      if (operator === ">=") return actual >= value;
      if (operator === "<") return actual < value;
      if (operator === "<=") return actual <= value;
    }

    const left = String(actual).toLowerCase();
    const right = String(value).toLowerCase();
    return operator === "=" ? left === right : operator === "!=" ? left !== right : false;
  });
}
