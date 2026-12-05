import type { SavedSearchRecord } from "@/lib/types";

export async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    cache: "no-store",
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? `Request failed with status ${response.status}.`);
  }
  return payload;
}

export type SearchHistoryItem = {
  id: string;
  query: string;
  timeRange: string;
  index: string;
  ranAt: string;
  total?: number;
};

const searchHistoryKey = "splunk-reference:search-history";

export function readSearchHistory(): SearchHistoryItem[] {
  try {
    const stored = window.localStorage.getItem(searchHistoryKey);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is SearchHistoryItem => {
      if (!value || typeof value !== "object") return false;
      const item = value as Partial<SearchHistoryItem>;
      return typeof item.id === "string" && typeof item.query === "string" &&
        typeof item.timeRange === "string" && typeof item.index === "string" &&
        typeof item.ranAt === "string";
    });
  } catch {
    return [];
  }
}

export function rememberSearch(item: Omit<SearchHistoryItem, "id" | "ranAt">) {
  const current = readSearchHistory();
  const next: SearchHistoryItem = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ranAt: new Date().toISOString(),
  };
  const matching = current.filter(
    (previous) =>
      previous.query !== next.query ||
      previous.timeRange !== next.timeRange ||
      previous.index !== next.index,
  );
  try {
    window.localStorage.setItem(searchHistoryKey, JSON.stringify([next, ...matching].slice(0, 30)));
  } catch {
    // Search results still work when browser storage is disabled.
  }
}

export function asSearchPreset(record: SavedSearchRecord) {
  return {
    name: record.name,
    query: record.query,
    timeRange: record.timeRange,
    index: record.index,
  };
}
