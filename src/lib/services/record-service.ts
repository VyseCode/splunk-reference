import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import AlertRule from "@/lib/models/AlertRule";
import Dashboard from "@/lib/models/Dashboard";
import IndexedEvent from "@/lib/models/IndexedEvent";
import InvestigationCase from "@/lib/models/InvestigationCase";
import SavedSearch from "@/lib/models/SavedSearch";
import { connectToDatabase } from "@/lib/db";
import { ApiInputError } from "@/lib/api-errors";
import { matchesSearchQuery, parseSearchQuery } from "@/lib/search-query";
import type { AlertRuleRecord, EventRecord } from "@/lib/types";

function serializeRecord<T extends { _id: mongoose.Types.ObjectId | string }>(record: T) {
  const plain = "toObject" in record
    ? (record as T & { toObject: () => Record<string, unknown> }).toObject()
    : record as unknown as Record<string, unknown>;
  const id = String(plain._id);
  const createdAt = plain.createdAt ? new Date(String(plain.createdAt)).toISOString() : undefined;
  const updatedAt = plain.updatedAt ? new Date(String(plain.updatedAt)).toISOString() : undefined;
  const lastTriggeredAt = plain.lastTriggeredAt
    ? new Date(String(plain.lastTriggeredAt)).toISOString()
    : null;
  const panels = Array.isArray(plain.panels)
    ? plain.panels.map((panel) => {
        const value = panel as Record<string, unknown>;
        return {
          id: String(value.panelId),
          title: value.title,
          visualization: value.visualization,
          query: value.query,
        };
      })
    : undefined;

  return {
    ...plain,
    _id: id,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
    ...(plain.lastTriggeredAt !== undefined ? { lastTriggeredAt } : {}),
    ...(panels ? { panels } : {}),
  };
}

export async function listSavedSearches() {
  await connectToDatabase();
  const records = await SavedSearch.find({}).sort({ createdAt: -1 }).lean();
  return records.map((record) => serializeRecord(record));
}

export async function createSavedSearch(input: {
  name: string;
  query: string;
  timeRange: string;
  index: string;
}) {
  parseSearchQuery(input.query);
  await connectToDatabase();
  const record = await SavedSearch.create(input);
  return serializeRecord(record);
}

export async function listDashboards() {
  await connectToDatabase();
  const records = await Dashboard.find({}).sort({ updatedAt: -1 }).lean();
  return records.map((record) => serializeRecord(record));
}

export async function createDashboard(input: {
  title: string;
  description: string;
  panels: { title: string; visualization: "stat" | "line" | "bar" | "table"; query: string }[];
}) {
  input.panels.forEach((panel) => parseSearchQuery(panel.query));
  await connectToDatabase();
  const record = await Dashboard.create({
    ...input,
    panels: input.panels.map((panel) => ({ ...panel, panelId: randomUUID() })),
  });
  return serializeRecord(record);
}

async function getMatchingEventCount(query: string) {
  const clauses = parseSearchQuery(query);
  const documents = await IndexedEvent.find({}, undefined, { lean: true });
  const events = documents as unknown as (EventRecord & { timestamp: Date })[];
  return events.filter((event) => {
    const record = { ...event, timestamp: new Date(event.timestamp).toISOString() } as EventRecord;
    return matchesSearchQuery(record, clauses);
  }).length;
}

export async function listAlertRules() {
  await connectToDatabase();
  const rules = await AlertRule.find({}).sort({ createdAt: -1 }).lean();
  const records = await Promise.all(
    rules.map(async (rule) => ({
      ...serializeRecord(rule),
      matchingEvents: await getMatchingEventCount(rule.query),
    })),
  );
  return records;
}

export async function createAlertRule(input: {
  name: string;
  query: string;
  severity: string;
  threshold: number;
}) {
  parseSearchQuery(input.query);
  await connectToDatabase();
  const record = await AlertRule.create(input);
  return serializeRecord(record);
}

export async function setAlertEnabled(id: string, enabled: boolean) {
  await connectToDatabase();
  if (!mongoose.isValidObjectId(id)) return null;
  const record = await AlertRule.findByIdAndUpdate(
    id,
    { $set: { enabled } },
    { new: true, runValidators: true },
  );
  return record ? serializeRecord(record) : null;
}

export async function listInvestigationCases() {
  await connectToDatabase();
  const records = await InvestigationCase.find({}).sort({ updatedAt: -1 }).lean();
  return records.map((record) => serializeRecord(record));
}

export async function createInvestigationCase(input: {
  title: string;
  description: string;
  severity: string;
  assignee: string;
  eventIds: string[];
}) {
  await connectToDatabase();
  if (input.eventIds.length) {
    const found = await IndexedEvent.countDocuments({ eventId: { $in: input.eventIds } });
    if (found !== input.eventIds.length) {
      throw new ApiInputError("One or more linked demo events were not found.");
    }
  }
  const record = await InvestigationCase.create(input);
  return serializeRecord(record);
}

export async function updateInvestigationCase(
  id: string,
  updates: { status?: "open" | "in_progress" | "closed"; assignee?: string },
) {
  await connectToDatabase();
  if (!mongoose.isValidObjectId(id)) return null;
  const record = await InvestigationCase.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true },
  );
  return record ? serializeRecord(record) : null;
}

export type SerializedAlertRule = AlertRuleRecord & { matchingEvents: number };
