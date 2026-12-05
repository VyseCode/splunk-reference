"use client";

import {
  BookmarkPlus,
  ChevronDown,
  CircleHelp,
  Clock3,
  Database,
  Download,
  ExternalLink,
  FilePlus2,
  Filter,
  LoaderCircle,
  PanelRightClose,
  Play,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { fetchJson, rememberSearch } from "@/lib/client-api";
import type { EventRecord, SearchResult } from "@/lib/types";

type SearchPreset = {
  name?: string;
  query: string;
  timeRange: string;
  index: string;
};

type EventExplorerProps = {
  indexes: string[];
  sourcetypes: string[];
  requestedSearch: SearchPreset | null;
  onSearchLoaded: () => void;
  onNotice: (message: string) => void;
};

type Filters = {
  query: string;
  timeRange: string;
  index: string;
  sourcetype: string;
  limit: number;
};

const initialFilters: Filters = {
  query: "",
  timeRange: "24h",
  index: "*",
  sourcetype: "*",
  limit: 50,
};

const timeOptions = [
  ["15m", "Last 15 minutes"],
  ["1h", "Last 1 hour"],
  ["24h", "Last 24 hours"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["all", "All time"],
];

function prettyTime(timestamp: string) {
  return new Date(timestamp).toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function queryValue(value: string | number | boolean) {
  return typeof value === "number" || typeof value === "boolean"
    ? String(value)
    : `"${value.replaceAll('"', "")}"`;
}

export default function EventExplorer({
  indexes,
  sourcetypes,
  requestedSearch,
  onSearchLoaded,
  onNotice,
}: EventExplorerProps) {
  const [filters, setFilters] = useState(initialFilters);
  const filtersRef = useRef(initialFilters);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null);
  const [eventLoading, setEventLoading] = useState(false);
  const [fieldFilter, setFieldFilter] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveError, setSaveError] = useState("");
  const [caseOpen, setCaseOpen] = useState(false);
  const [caseTitle, setCaseTitle] = useState("");
  const [caseAssignee, setCaseAssignee] = useState("Unassigned");
  const [caseDescription, setCaseDescription] = useState("");
  const [caseSeverity, setCaseSeverity] = useState("warning");
  const [caseError, setCaseError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  const runSearch = useCallback(async (overrides: Partial<Filters> = {}) => {
    const activeFilters = { ...filtersRef.current, ...overrides };
    filtersRef.current = activeFilters;
    setFilters(activeFilters);
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        query: activeFilters.query,
        timeRange: activeFilters.timeRange,
        index: activeFilters.index,
        sourcetype: activeFilters.sourcetype,
        limit: String(activeFilters.limit),
      });
      const data = await fetchJson<SearchResult>(`/api/events?${params.toString()}`);
      setResult(data);
      rememberSearch({
        query: activeFilters.query,
        timeRange: activeFilters.timeRange,
        index: activeFilters.index,
        total: data.total,
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The search could not be completed.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void runSearch();
  }, [runSearch]);

  useEffect(() => {
    if (!requestedSearch) return;
    const next = {
      ...filtersRef.current,
      query: requestedSearch.query,
      timeRange: requestedSearch.timeRange,
      index: requestedSearch.index,
      sourcetype: "*",
    };
    filtersRef.current = next;
    setFilters(next);
    void runSearch(next);
    onSearchLoaded();
  }, [requestedSearch, runSearch, onSearchLoaded]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runSearch();
  }

  function submitOnShortcut(event: KeyboardEvent<HTMLInputElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void runSearch();
    }
  }

  async function openEvent(eventId: string) {
    setEventLoading(true);
    setSelectedEvent(null);
    try {
      const response = await fetchJson<{ event: EventRecord }>(`/api/events/${encodeURIComponent(eventId)}`);
      setSelectedEvent(response.event);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Event details could not be loaded.");
    } finally {
      setEventLoading(false);
    }
  }

  function addFieldFilter(name: string, value: string) {
    const clause = `${name}=${queryValue(value)}`;
    const query = filters.query.trim()
      ? `${filters.query.trim()} AND ${clause}`
      : clause;
    setFilters((current) => ({ ...current, query }));
  }

  async function saveCurrentSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError("");
    setSubmitting(true);
    try {
      await fetchJson("/api/saved-searches", {
        method: "POST",
        body: JSON.stringify({
          name: saveName,
          query: filters.query,
          timeRange: filters.timeRange,
          index: filters.index,
        }),
      });
      setSaveOpen(false);
      setSaveName("");
      onNotice("Saved search added to this local workspace.");
    } catch (requestError) {
      setSaveError(requestError instanceof Error ? requestError.message : "Could not save search.");
    } finally {
      setSubmitting(false);
    }
  }

  function beginCase(event?: EventRecord) {
    setCaseTitle(event ? `Review ${event.severity} event on ${event.host}` : "");
    setCaseDescription(event ? event.message : "");
    setCaseSeverity(event?.severity ?? "warning");
    setCaseAssignee("Unassigned");
    setCaseError("");
    setCaseOpen(true);
  }

  async function createCase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCaseError("");
    setSubmitting(true);
    try {
      await fetchJson("/api/cases", {
        method: "POST",
        body: JSON.stringify({
          title: caseTitle,
          description: caseDescription,
          severity: caseSeverity,
          assignee: caseAssignee,
          eventIds: selectedEvent ? [selectedEvent.eventId] : [],
        }),
      });
      setCaseOpen(false);
      setSelectedEvent(null);
      onNotice("Investigation case opened and saved locally.");
    } catch (requestError) {
      setCaseError(requestError instanceof Error ? requestError.message : "Could not open investigation.");
    } finally {
      setSubmitting(false);
    }
  }

  const visibleFields = (result?.facets.fields ?? []).filter((field) =>
    field.name.toLowerCase().includes(fieldFilter.toLowerCase()),
  );
  const currentResults = result?.events ?? [];

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Search &amp; Analyze</div>
          <h1>Security event explorer</h1>
          <p className="heading-subtitle">
            Search indexed demo events and investigate activity across your environment.
          </p>
        </div>
        <div className="heading-actions">
          <button className="button" onClick={() => void runSearch()}><RefreshCw size={13} /> Refresh</button>
          <button className="button" onClick={() => beginCase()}><FilePlus2 size={13} /> New case</button>
        </div>
      </div>

      <section className="stat-grid" aria-label="Event overview">
        <article className="stat-card">
          <div className="stat-label">Events in selected time</div>
          <div className="stat-value">{result?.total.toLocaleString() ?? "—"}</div>
          <div className="stat-detail">Synthetic fixture events · {filters.timeRange}</div>
        </article>
        <article className="stat-card">
          <div className="stat-label">Indexes</div>
          <div className="stat-value">{indexes.length}</div>
          <div className="stat-detail">{indexes.length ? indexes.join(" · ") : "Loading local index catalog"}</div>
        </article>
        <article className="stat-card">
          <div className="stat-label">Matching sourcetypes</div>
          <div className="stat-value">{result?.facets.sourcetypes.length ?? "—"}</div>
          <div className="stat-detail">{result?.facets.sourcetypes.slice(0, 3).map((item) => item.value).join(" · ") || "No matching sources"}</div>
        </article>
        <article className="stat-card">
          <div className="stat-label">Search runtime</div>
          <div className="stat-value">{result ? `${result.elapsedMs} ms` : "—"}</div>
          <div className="stat-detail">Local fixture search · no external sources</div>
        </article>
      </section>

      <section className="panel" aria-label="Search events">
        <form onSubmit={submitSearch}>
          <div className="search-composer">
            <Search className="search-icon" size={17} aria-hidden="true" />
            <input
              className="search-input"
              aria-label="Search query"
              placeholder={'severity="error" AND index="security"'}
              value={filters.query}
              onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
              onKeyDown={submitOnShortcut}
              autoComplete="off"
              spellCheck={false}
            />
            <select
              className="select-control"
              aria-label="Time range"
              value={filters.timeRange}
              onChange={(event) => setFilters((current) => ({ ...current, timeRange: event.target.value }))}
            >
              {timeOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
            <select
              className="select-control"
              aria-label="Index"
              value={filters.index}
              onChange={(event) => setFilters((current) => ({ ...current, index: event.target.value }))}
            >
              <option value="*">All indexes</option>
              {indexes.map((index) => <option value={index} key={index}>{index}</option>)}
            </select>
            <select
              className="select-control"
              aria-label="Sourcetype"
              value={filters.sourcetype}
              onChange={(event) => setFilters((current) => ({ ...current, sourcetype: event.target.value }))}
            >
              <option value="*">All sourcetypes</option>
              {sourcetypes.map((sourcetype) => <option value={sourcetype} key={sourcetype}>{sourcetype}</option>)}
            </select>
            <button type="submit" className="button button-primary" disabled={loading}>
              {loading ? <LoaderCircle size={13} className="spin" /> : <Play size={12} fill="currentColor" />} Search
            </button>
          </div>
          <div className="search-help">
            <span>Restricted filters · <code>field=&quot;value&quot; AND field&gt;=number</code></span>
            <span><CircleHelp size={11} /> No SPL, shell commands, or code · Ctrl/⌘ + Enter</span>
          </div>
        </form>
        {error && (
          <div className="inline-error search-error" role="alert">
            <span>{error}</span>
            <button className="button button-quiet" onClick={() => void runSearch()}>Retry</button>
          </div>
        )}
      </section>

      <div className="explorer-layout">
        <section className="panel results-panel" aria-label="Event results">
          <div className="results-toolbar">
            <div className="results-count">
              {result ? `${result.total.toLocaleString()} events` : "Event results"}
              {result && <span>· {result.elapsedMs} ms</span>}
            </div>
            <div className="toolbar-actions">
              <button className="button button-quiet" onClick={() => { setSaveName(filters.query ? "Search: " + filters.query.slice(0, 42) : "All recent events"); setSaveError(""); setSaveOpen(true); }}>
                <BookmarkPlus size={13} /> Save search
              </button>
              <button className="icon-button" aria-label="Export visible events" title="Export visible events" onClick={() => {
                const blob = new Blob([JSON.stringify(currentResults, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement("a");
                anchor.href = url;
                anchor.download = "splunk-demo-events.json";
                anchor.click();
                URL.revokeObjectURL(url);
              }}><Download size={14} /></button>
            </div>
          </div>
          {loading && <div className="loading"><LoaderCircle size={17} className="spin" /> Searching synthetic event fixtures…</div>}
          {!loading && !error && result?.total === 0 && (
            <div className="empty-state"><div className="empty-icon"><Filter size={22} /></div><strong>No events match this search</strong><span>Adjust the filters or select a wider time range.</span></div>
          )}
          {!loading && !error && result && result.total > 0 && (
            <>
              <div className="event-table-wrap">
                <table className="event-table">
                  <thead><tr><th>Time</th><th>Severity</th><th>Source type</th><th>Index</th><th>Host</th><th>Event</th><th aria-label="Open details" /></tr></thead>
                  <tbody>
                    {currentResults.map((event) => (
                      <tr
                        className="event-row"
                        key={event.eventId}
                        onClick={() => void openEvent(event.eventId)}
                        onKeyDown={(keyboardEvent) => {
                          if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") void openEvent(event.eventId);
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label={`Open ${event.severity} event on ${event.host}`}
                      >
                        <td className="event-time">{prettyTime(event.timestamp)}</td>
                        <td><span className={`severity severity-${event.severity}`}>{event.severity}</span></td>
                        <td><span className="source-pill">{event.sourcetype}</span></td>
                        <td className="mono">{event.index}</td>
                        <td className="mono">{event.host}</td>
                        <td><div className="event-message">{event.message}</div></td>
                        <td><ExternalLink size={12} className="muted" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="table-footer">
                <span>Showing {currentResults.length} of {result.total.toLocaleString()} events</span>
                <label className="rows-control">Rows <select aria-label="Rows per page" className="select-control compact-select" value={filters.limit} onChange={(event) => void runSearch({ limit: Number(event.target.value) })}><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label>
              </div>
            </>
          )}
          {!loading && error && !result && <div className="empty-state"><div className="empty-icon">!</div><strong>Search could not be completed</strong><span>Check the local database connection and try again.</span></div>}
        </section>

        <aside className="panel field-panel" aria-label="Available event fields">
          <div className="panel-header">
            <div><div className="panel-title">Interesting fields</div><div className="panel-subtitle">{visibleFields.length} fields in matching events</div></div>
            <ChevronDown size={14} className="muted" />
          </div>
          <div className="field-search-wrap"><input className="field-search" placeholder="Filter fields" aria-label="Filter fields" value={fieldFilter} onChange={(event) => setFieldFilter(event.target.value)} /></div>
          {visibleFields.length ? visibleFields.map((field) => (
            <button className="field-row field-button" key={field.name} onClick={() => addFieldFilter(field.name, field.values[0] ?? "")} title={`Add ${field.name} filter`}>
              <span>{field.name}</span><span>{field.count}</span>
            </button>
          )) : <div className="field-empty">Fields will appear when events match.</div>}
          {visibleFields.slice(0, 5).map((field) => (
            <div className="field-values" key={`${field.name}-values`}>
              {field.values.slice(0, 3).map((value) => (
                <button key={value} className="field-value" onClick={() => addFieldFilter(field.name, value)}>{value}</button>
              ))}
            </div>
          ))}
          <div className="field-footer"><Database size={11} /> Local indexed fields only</div>
        </aside>
      </div>

      {eventLoading && (
        <><div className="drawer-backdrop" onClick={() => setEventLoading(false)} /><aside className="detail-drawer"><div className="drawer-header"><div className="panel-title">Event details</div><LoaderCircle size={16} className="spin" /></div><div className="loading">Loading event fields…</div></aside></>
      )}
      {selectedEvent && (
        <>
          <div className="drawer-backdrop" onClick={() => setSelectedEvent(null)} />
          <aside className="detail-drawer" aria-label="Event details">
            <div className="drawer-header">
              <div><div className="panel-title">Event details</div><div className="panel-subtitle">{selectedEvent.eventId}</div></div>
              <button className="icon-button" onClick={() => setSelectedEvent(null)} aria-label="Close event details"><PanelRightClose size={16} /></button>
            </div>
            <div className="drawer-body">
              <div className="event-detail-top">
                <span className={`severity severity-${selectedEvent.severity}`}>{selectedEvent.severity}</span>
                <span className="muted">{prettyTime(selectedEvent.timestamp)}</span>
              </div>
              <p className="event-detail-message">{selectedEvent.message}</p>
              <div className="detail-actions">
                <button className="button button-primary" onClick={() => beginCase(selectedEvent)}><FilePlus2 size={13} /> Open investigation</button>
                <button className="button" onClick={() => {
                  setFilters((current) => ({ ...current, query: `host=${queryValue(selectedEvent.host)}` }));
                  setSelectedEvent(null);
                }}><Search size={13} /> Search this host</button>
              </div>
              <h3 className="drawer-section-title">Event fields</h3>
              <div className="field-grid">
                {[
                  ["index", selectedEvent.index],
                  ["sourcetype", selectedEvent.sourcetype],
                  ["source", selectedEvent.source],
                  ["host", selectedEvent.host],
                  ["severity", selectedEvent.severity],
                  ...Object.entries(selectedEvent.fields),
                ].map(([label, value]) => (
                  <div className="field-box" key={label}>
                    <div className="field-box-label">{label}</div>
                    <div className="field-box-value">{String(value)}</div>
                  </div>
                ))}
              </div>
              <h3 className="drawer-section-title">Raw event</h3>
              <pre className="raw-event">{JSON.stringify({
                _time: selectedEvent.timestamp,
                index: selectedEvent.index,
                sourcetype: selectedEvent.sourcetype,
                source: selectedEvent.source,
                host: selectedEvent.host,
                severity: selectedEvent.severity,
                message: selectedEvent.message,
                ...selectedEvent.fields,
              }, null, 2)}</pre>
              <div className="demo-footnote"><Clock3 size={12} /> Synthetic fixture · event content is illustrative</div>
            </div>
          </aside>
        </>
      )}

      {saveOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSaveOpen(false); }}>
          <form className="modal" onSubmit={(event) => void saveCurrentSearch(event)}>
            <div className="modal-head"><h2>Save search</h2><button type="button" className="icon-button" onClick={() => setSaveOpen(false)} aria-label="Close"><X size={15} /></button></div>
            <div className="modal-body">
              <label className="form-label">Search name<input autoFocus className="form-input" required minLength={2} maxLength={100} value={saveName} onChange={(event) => setSaveName(event.target.value)} placeholder="e.g. Privileged login failures" /></label>
              <div className="modal-context">Query: <code>{filters.query || "All events"}</code> · {filters.timeRange} · {filters.index}</div>
              <div className="demo-footnote">Saved searches are stored in the local Splunk demo database.</div>
              {saveError && <div className="inline-error" role="alert">{saveError}</div>}
            </div>
            <div className="modal-actions"><button type="button" className="button" onClick={() => setSaveOpen(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={submitting}>{submitting ? "Saving…" : "Save search"}</button></div>
          </form>
        </div>
      )}

      {caseOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCaseOpen(false); }}>
          <form className="modal" onSubmit={(event) => void createCase(event)}>
            <div className="modal-head"><h2>Open investigation case</h2><button type="button" className="icon-button" onClick={() => setCaseOpen(false)} aria-label="Close"><X size={15} /></button></div>
            <div className="modal-body">
              <label className="form-label">Case title<input autoFocus className="form-input" required minLength={3} maxLength={120} value={caseTitle} onChange={(event) => setCaseTitle(event.target.value)} placeholder="Describe the investigation" /></label>
              <label className="form-label">Summary<textarea className="form-textarea" maxLength={1000} value={caseDescription} onChange={(event) => setCaseDescription(event.target.value)} placeholder="Add context for the local investigation" /></label>
              <div className="form-row">
                <label className="form-label">Severity<select className="form-select" value={caseSeverity} onChange={(event) => setCaseSeverity(event.target.value)}>{["critical", "error", "warning", "info", "low"].map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
                <label className="form-label">Assignee<input className="form-input" maxLength={80} value={caseAssignee} onChange={(event) => setCaseAssignee(event.target.value)} /></label>
              </div>
              {selectedEvent && <div className="modal-context">Linked event <code>{selectedEvent.eventId}</code> · {selectedEvent.host}</div>}
              <div className="demo-footnote">This creates a local demo case only. No notifications are sent.</div>
              {caseError && <div className="inline-error" role="alert">{caseError}</div>}
            </div>
            <div className="modal-actions"><button type="button" className="button" onClick={() => setCaseOpen(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={submitting}>{submitting ? "Opening…" : "Open case"}</button></div>
          </form>
        </div>
      )}
    </>
  );
}
