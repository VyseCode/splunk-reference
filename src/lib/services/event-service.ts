import { connectToDatabase } from "@/lib/db";
import IndexedEvent from "@/lib/models/IndexedEvent";
import { eventSearchSchema } from "@/lib/schemas";
import { matchesSearchQuery, parseSearchQuery } from "@/lib/search-query";
import type { EventRecord, FieldValue, SearchResult } from "@/lib/types";

type EventDocument = {
  eventId: string;
  timestamp: Date;
  index: string;
  sourcetype: string;
  source: string;
  host: string;
  severity: EventRecord["severity"];
  message: string;
  fields: Record<string, FieldValue>;
};

function toEventRecord(document: EventDocument): EventRecord {
  return {
    eventId: document.eventId,
    timestamp: new Date(document.timestamp).toISOString(),
    index: document.index,
    sourcetype: document.sourcetype,
    source: document.source,
    host: document.host,
    severity: document.severity,
    message: document.message,
    fields: document.fields ?? {},
  };
}

function getStartTime(range: string, now: Date) {
  const minutes: Record<string, number | null> = {
    "15m": 15,
    "1h": 60,
    "24h": 1_440,
    "7d": 10_080,
    "30d": 43_200,
    all: null,
  };
  const duration = minutes[range];
  return duration === null ? null : new Date(now.getTime() - duration * 60_000);
}

function tally(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((left, right) => right.count - left.count || left.value.localeCompare(right.value));
}

export async function searchEvents(rawInput: unknown): Promise<SearchResult> {
  const startedAt = performance.now();
  const input = eventSearchSchema.parse(rawInput);
  const clauses = parseSearchQuery(input.query);
  await connectToDatabase();

  const documents = (await IndexedEvent.find({}, undefined, { lean: true }).sort({ timestamp: -1 })) as unknown as EventDocument[];
  const now = new Date();
  const startTime = getStartTime(input.timeRange, now);
  const matching = documents
    .map(toEventRecord)
    .filter((event) => {
      if (startTime && new Date(event.timestamp) < startTime) return false;
      if (input.index !== "*" && event.index !== input.index) return false;
      if (input.sourcetype !== "*" && event.sourcetype !== input.sourcetype) return false;
      return matchesSearchQuery(event, clauses);
    });

  const fieldNames = [
    "host", "source", "sourcetype", "index", "severity", "user", "src_ip", "dest_ip",
    "action", "request_path", "process", "status_code", "risk_score",
  ];
  const fields = fieldNames
    .map((name) => {
      const values = matching.map((event) => {
        const value = name in event ? event[name as keyof EventRecord] : event.fields[name];
        return value === undefined ? "" : String(value);
      }).filter(Boolean);
      return {
        name,
        count: values.length,
        values: [...new Set(values)].slice(0, 5),
      };
    })
    .filter((field) => field.count > 0)
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name));

  return {
    events: matching.slice(0, input.limit),
    total: matching.length,
    facets: {
      indexes: tally(matching.map((event) => event.index)),
      sourcetypes: tally(matching.map((event) => event.sourcetype)),
      fields,
    },
    elapsedMs: Math.max(0, Math.round(performance.now() - startedAt)),
  };
}

export async function getEventById(eventId: string) {
  await connectToDatabase();
  const document = (await IndexedEvent.findOne({ eventId }, undefined, { lean: true })) as EventDocument | null;
  return document ? toEventRecord(document) : null;
}

export async function getIndexedDataSummary() {
  await connectToDatabase();
  const [total, indexes, sourcetypes, newest] = await Promise.all([
    IndexedEvent.countDocuments(),
    IndexedEvent.distinct("index"),
    IndexedEvent.distinct("sourcetype"),
    IndexedEvent.findOne({}, { timestamp: 1 }, { sort: { timestamp: -1 }, lean: true }),
  ]);
  const [ingestion, sourcetypeStats] = await Promise.all([
    Promise.all(
      indexes.map(async (index: string) => {
        const [eventCount, sourceCount, newestForIndex] = await Promise.all([
          IndexedEvent.countDocuments({ index }),
          IndexedEvent.distinct("source", { index }).then((sources) => sources.length),
          IndexedEvent.findOne({ index }, { timestamp: 1 }, { sort: { timestamp: -1 }, lean: true }),
        ]);
        return {
          index,
          status: "healthy" as const,
          sourceCount,
          eventCount,
          lastEventAt: newestForIndex?.timestamp ? new Date(newestForIndex.timestamp).toISOString() : null,
          note: "Simulated fixture stream",
        };
      }),
    ),
    Promise.all(
      sourcetypes.map(async (sourcetype: string) => ({
        sourcetype,
        eventCount: await IndexedEvent.countDocuments({ sourcetype }),
      })),
    ),
  ]);
  return {
    demoData: true,
    totalEvents: total,
    indexCount: indexes.length,
    sourcetypeCount: sourcetypes.length,
    indexes: indexes.sort(),
    sourcetypes: sourcetypes.sort(),
    newestEventAt: newest?.timestamp ? new Date(newest.timestamp).toISOString() : null,
    ingestion,
    sourcetypeStats: sourcetypeStats.sort((left, right) => right.eventCount - left.eventCount),
  };
}
