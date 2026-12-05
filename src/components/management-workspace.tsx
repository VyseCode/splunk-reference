"use client";

import {
  Activity,
  AlertTriangle,
  BellRing,
  Check,
  Database,
  FolderKanban,
  LoaderCircle,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { fetchJson, readSearchHistory, type SearchHistoryItem } from "@/lib/client-api";
import type {
  AlertRuleRecord,
  DashboardPanel,
  EventRecord,
  InvestigationCaseRecord,
  SavedSearchRecord,
} from "@/lib/types";

type ManagementSection = "dashboards" | "alerts" | "cases" | "history" | "inputs";
type PanelInput = { title: string; visualization: "stat" | "line" | "bar" | "table"; query: string };
type DashboardItem = { _id: string; title: string; description: string; panels: DashboardPanel[]; updatedAt: string };
type AlertItem = AlertRuleRecord & { matchingEvents: number };
type InputHealth = {
  status: string;
  demoData: boolean;
  totalEvents: number;
  indexCount: number;
  sourcetypeCount: number;
  indexes: string[];
  sourcetypes: string[];
  ingestion: { index: string; status: string; sourceCount: number; eventCount: number; lastEventAt: string | null; note: string }[];
  sourcetypeStats: { sourcetype: string; eventCount: number }[];
};
type PanelResult = { total: number; events: EventRecord[] };

type ManagementWorkspaceProps = {
  section: ManagementSection;
  onNotice: (message: string) => void;
  onSearchLoad: (preset: { name?: string; query: string; timeRange: string; index: string }) => void;
};

const severityOrder = ["critical", "error", "warning", "info", "low"] as const;
const visualizations = [
  ["stat", "Single value"],
  ["line", "Time series"],
  ["bar", "Bar chart"],
  ["table", "Event table"],
] as const;

function formattedDate(value: string | null | undefined) {
  return value
    ? new Date(value).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
    : "No event yet";
}

function panelBars(total: number, panelIndex: number) {
  return Array.from({ length: 14 }, (_, index) => {
    const seed = Math.abs(Math.sin((index + 1) * (panelIndex + 2) * (total + 7)));
    return `${12 + Math.round(seed * 78)}%`;
  });
}

export default function ManagementWorkspace({ section, onNotice, onSearchLoad }: ManagementWorkspaceProps) {
  const [loading, setLoading] = useState(true);
  const [loadedSection, setLoadedSection] = useState<ManagementSection | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [dashboards, setDashboards] = useState<DashboardItem[]>([]);
  const [selectedDashboardId, setSelectedDashboardId] = useState("");
  const [panelResults, setPanelResults] = useState<Record<string, PanelResult>>({});
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [cases, setCases] = useState<InvestigationCaseRecord[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearchRecord[]>([]);
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [inputHealth, setInputHealth] = useState<InputHealth | null>(null);
  const [historyTab, setHistoryTab] = useState<"saved" | "recent">("saved");
  const [searchFilter, setSearchFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<string>("warning");
  const [threshold, setThreshold] = useState(1);
  const [assignee, setAssignee] = useState("Unassigned");
  const [panels, setPanels] = useState<PanelInput[]>([
    { title: "Event volume", visualization: "stat", query: "" },
  ]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        if (section === "dashboards") {
          const response = await fetchJson<{ dashboards: DashboardItem[] }>("/api/dashboards");
          const allResults = await Promise.all(
            response.dashboards.flatMap((dashboard) =>
              dashboard.panels.map(async (panel) => {
                const params = new URLSearchParams({ query: panel.query, timeRange: "7d", limit: "100" });
                const result = await fetchJson<PanelResult>(`/api/events?${params}`);
                return [`${dashboard._id}:${panel.id}`, result] as const;
              }),
            ),
          );
          if (!active) return;
          setDashboards(response.dashboards);
          setPanelResults(Object.fromEntries(allResults));
          setSelectedDashboardId((current) =>
            response.dashboards.some((dashboard) => dashboard._id === current)
              ? current
              : response.dashboards[0]?._id ?? "",
          );
        } else if (section === "alerts") {
          const response = await fetchJson<{ alerts: AlertItem[] }>("/api/alerts");
          if (active) setAlerts(response.alerts);
        } else if (section === "cases") {
          const response = await fetchJson<{ cases: InvestigationCaseRecord[] }>("/api/cases");
          if (active) setCases(response.cases);
        } else if (section === "history") {
          const [saved] = await Promise.all([
            fetchJson<{ searches: SavedSearchRecord[] }>("/api/saved-searches"),
            Promise.resolve(null),
          ]);
          if (active) {
            setSavedSearches(saved.searches);
            setHistory(readSearchHistory());
          }
        } else {
          const response = await fetchJson<InputHealth>("/api/health");
          if (active) setInputHealth(response);
        }
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : "The local data view could not be loaded.");
      } finally {
        if (active) {
          setLoading(false);
          setLoadedSection(section);
        }
      }
    }

    void load();
    return () => { active = false; };
  }, [section, reloadKey]);

  const selectedDashboard = dashboards.find((dashboard) => dashboard._id === selectedDashboardId) ?? dashboards[0];
  const sectionReady = loadedSection === section;
  const filteredSavedSearches = useMemo(
    () => savedSearches.filter((search) => `${search.name} ${search.query}`.toLowerCase().includes(searchFilter.toLowerCase())),
    [savedSearches, searchFilter],
  );
  const filteredHistory = useMemo(
    () => history.filter((item) => `${item.query} ${item.index}`.toLowerCase().includes(searchFilter.toLowerCase())),
    [history, searchFilter],
  );

  function openCreate() {
    setTitle("");
    setDescription("");
    setQuery(section === "alerts" ? 'severity="critical"' : "");
    setSeverity("warning");
    setThreshold(1);
    setAssignee("Unassigned");
    setPanels([{ title: "Event volume", visualization: "stat", query: "" }]);
    setFormError("");
    setModalOpen(true);
  }

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      if (section === "dashboards") {
        const response = await fetchJson<{ dashboard: DashboardItem }>("/api/dashboards", {
          method: "POST",
          body: JSON.stringify({ title, description, panels }),
        });
        setSelectedDashboardId(response.dashboard._id);
        onNotice("Dashboard and panels saved to MongoDB.");
      } else if (section === "alerts") {
        await fetchJson("/api/alerts", {
          method: "POST",
          body: JSON.stringify({ name: title, query, severity, threshold }),
        });
        onNotice("Alert rule created. It is local-only and sends no notifications.");
      } else if (section === "cases") {
        await fetchJson("/api/cases", {
          method: "POST",
          body: JSON.stringify({ title, description, severity, assignee, eventIds: [] }),
        });
        onNotice("Investigation case opened in the local workspace.");
      }
      setModalOpen(false);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setFormError(requestError instanceof Error ? requestError.message : "The record could not be saved.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleAlert(alert: AlertItem) {
    try {
      await fetchJson(`/api/alerts/${alert._id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !alert.enabled }),
      });
      setReloadKey((key) => key + 1);
      onNotice(alert.enabled ? "Alert paused. No notifications will be sent." : "Alert resumed in this local demo.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Alert state could not be updated.");
    }
  }

  async function updateCase(caseRecord: InvestigationCaseRecord, updates: { status?: InvestigationCaseRecord["status"]; assignee?: string }) {
    try {
      await fetchJson(`/api/cases/${caseRecord._id}`, { method: "PATCH", body: JSON.stringify(updates) });
      setReloadKey((key) => key + 1);
      onNotice(updates.status === "closed" ? "Case closed." : "Case assignment or status updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Case could not be updated.");
    }
  }

  const headings: Record<ManagementSection, { eyebrow: string; title: string; subtitle: string; action: string }> = {
    dashboards: { eyebrow: "Analyze", title: "Dashboards", subtitle: "Build panels from your indexed synthetic events.", action: "New dashboard" },
    alerts: { eyebrow: "Detect", title: "Alert rules", subtitle: "Create and pause local search-based detection rules.", action: "Create alert" },
    cases: { eyebrow: "Investigate", title: "Notable findings & cases", subtitle: "Triage findings, assign an owner, and close investigations.", action: "Open case" },
    history: { eyebrow: "Search", title: "Search history", subtitle: "Return to recent searches or open a saved search.", action: "" },
    inputs: { eyebrow: "Data", title: "Data inputs", subtitle: "Inspect indexed fixture sources and simulated ingestion health.", action: "" },
  };
  const heading = headings[section];

  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow">{heading.eyebrow}</div><h1>{heading.title}</h1><p className="heading-subtitle">{heading.subtitle}</p></div>
        <div className="heading-actions">
          <button className="button" onClick={() => setReloadKey((key) => key + 1)}><RefreshCw size={13} /> Refresh</button>
          {heading.action && <button className="button button-primary" onClick={openCreate}><Plus size={14} /> {heading.action}</button>}
        </div>
      </div>

      {error && <div className="inline-error management-error" role="alert"><span>{error}</span><button className="button button-quiet" onClick={() => setReloadKey((key) => key + 1)}>Retry</button></div>}
      {loading || !sectionReady ? <div className="panel loading-panel"><LoaderCircle size={17} className="spin" /> Loading local {heading.title.toLowerCase()}…</div> : null}

      {!loading && sectionReady && !error && section === "dashboards" && (
        <DashboardView
          dashboards={dashboards}
          selected={selectedDashboard}
          results={panelResults}
          selectedId={selectedDashboardId}
          onSelect={setSelectedDashboardId}
          onCreate={openCreate}
        />
      )}

      {!loading && sectionReady && !error && section === "alerts" && (
        <section className="alert-list" aria-label="Alert rules">
          <div className="management-summary">
            <div className="mini-stat"><span>Rules</span><strong>{alerts.length}</strong></div>
            <div className="mini-stat"><span>Enabled</span><strong>{alerts.filter((alert) => alert.enabled).length}</strong></div>
            <div className="mini-stat"><span>Currently matching</span><strong>{alerts.filter((alert) => alert.matchingEvents >= alert.threshold).length}</strong></div>
            <div className="summary-note"><BellRing size={14} /> Evaluated against synthetic local events. No outbound notifications.</div>
          </div>
          {alerts.length === 0 ? <EmptyState title="No alert rules yet" copy="Create an alert rule with a safe query and a threshold." action="Create alert" onClick={openCreate} /> :
            <div className="record-list">{alerts.map((alert) => (
              <article className="record-card alert-card" key={alert._id}>
                <div className="record-leading"><span className={`severity severity-${alert.severity}`}>{alert.severity}</span></div>
                <div className="record-main">
                  <div className="record-title-line"><h2>{alert.name}</h2><span className={`state-pill ${alert.enabled ? "state-enabled" : "state-paused"}`}><i />{alert.enabled ? "Enabled" : "Paused"}</span></div>
                  <div className="query-chip">{alert.query}</div>
                  <div className="record-meta"><span>Threshold: {alert.threshold} matching {alert.threshold === 1 ? "event" : "events"}</span><span>{alert.matchingEvents} current matches</span><span>Last trigger: {formattedDate(alert.lastTriggeredAt)}</span></div>
                  <div className="demo-footnote"><Activity size={11} /> Alert state is simulated; this reference app does not send notifications.</div>
                </div>
                <button className="button" onClick={() => void toggleAlert(alert)} aria-label={alert.enabled ? `Pause ${alert.name}` : `Resume ${alert.name}`}>
                  {alert.enabled ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Resume</>}
                </button>
              </article>
            ))}</div>
          }
        </section>
      )}

      {!loading && sectionReady && !error && section === "cases" && (
        <section className="case-workspace" aria-label="Investigation cases">
          <div className="management-summary">
            <div className="mini-stat"><span>All cases</span><strong>{cases.length}</strong></div>
            <div className="mini-stat"><span>Open</span><strong>{cases.filter((item) => item.status !== "closed").length}</strong></div>
            <div className="mini-stat"><span>Closed</span><strong>{cases.filter((item) => item.status === "closed").length}</strong></div>
            <div className="summary-note"><FolderKanban size={14} /> Local investigation workflow · linked events are synthetic.</div>
          </div>
          {cases.length === 0 ? <EmptyState title="No investigation cases" copy="Open a local case from an event or create one here." action="Open case" onClick={openCreate} /> :
            <div className="record-list">{cases.map((caseRecord) => (
              <article className={`record-card case-card case-${caseRecord.status}`} key={caseRecord._id}>
                <div className="record-leading case-mark"><ShieldAlert size={18} /></div>
                <div className="record-main">
                  <div className="record-title-line"><h2>{caseRecord.title}</h2><span className={`case-status status-${caseRecord.status}`}>{caseRecord.status.replace("_", " ")}</span></div>
                  <p className="case-description">{caseRecord.description || "No summary provided."}</p>
                  <div className="record-meta"><span className={`severity severity-${caseRecord.severity}`}>{caseRecord.severity}</span><span>{caseRecord.eventIds.length} linked event{caseRecord.eventIds.length === 1 ? "" : "s"}</span><span>Updated {formattedDate(caseRecord.updatedAt)}</span></div>
                  {caseRecord.eventIds.length > 0 && <div className="linked-events">{caseRecord.eventIds.map((id) => <span className="source-pill" key={id}>{id}</span>)}</div>}
                  <label className="assignee-editor">Assigned to <input className="form-input" key={`${caseRecord._id}-${caseRecord.assignee}`} defaultValue={caseRecord.assignee} aria-label={`Assignee for ${caseRecord.title}`} maxLength={80} onBlur={(event) => {
                    const nextAssignee = event.currentTarget.value.trim();
                    if (nextAssignee && nextAssignee !== caseRecord.assignee) void updateCase(caseRecord, { assignee: nextAssignee });
                  }} /><span className="tiny">Press Tab to save</span></label>
                </div>
                <div className="case-actions">
                  <label className="tiny">Status<select className="select-control status-select" aria-label={`Status for ${caseRecord.title}`} value={caseRecord.status} onChange={(event) => void updateCase(caseRecord, { status: event.target.value as InvestigationCaseRecord["status"] })}>
                    <option value="open">Open</option><option value="in_progress">In progress</option><option value="closed">Closed</option>
                  </select></label>
                  {caseRecord.status !== "closed" && <button className="button button-quiet" onClick={() => void updateCase(caseRecord, { status: "closed" })}><Check size={13} /> Close case</button>}
                </div>
              </article>
            ))}</div>
          }
        </section>
      )}

      {!loading && sectionReady && !error && section === "history" && (
        <section className="panel history-panel">
          <div className="history-toolbar">
            <div className="tabbar">
              <button className={`tab${historyTab === "saved" ? " active" : ""}`} onClick={() => setHistoryTab("saved")}>Saved searches <span className="tab-count">{savedSearches.length}</span></button>
              <button className={`tab${historyTab === "recent" ? " active" : ""}`} onClick={() => setHistoryTab("recent")}>Recent activity <span className="tab-count">{history.length}</span></button>
            </div>
            <div className="history-filter"><Search size={13} /><input value={searchFilter} onChange={(event) => setSearchFilter(event.target.value)} aria-label="Filter search history" placeholder="Filter searches" /></div>
          </div>
          {historyTab === "saved" ? (
            filteredSavedSearches.length ? <div className="history-list">{filteredSavedSearches.map((item) => (
              <SearchHistoryRow key={item._id} title={item.name} query={item.query} timeRange={item.timeRange} index={item.index} detail={`Saved ${formattedDate(item.createdAt)}`} onRun={() => onSearchLoad(item)} />
            ))}</div> : <EmptyState title="No saved searches" copy="Use Save search in the event explorer to keep a query here." />
          ) : (
            filteredHistory.length ? <div className="history-list">{filteredHistory.map((item) => (
              <SearchHistoryRow key={item.id} title={item.query || "All indexed events"} query={item.query} timeRange={item.timeRange} index={item.index} detail={`${item.total ?? 0} results · ${formattedDate(item.ranAt)}`} onRun={() => onSearchLoad(item)} />
            ))}</div> : <EmptyState title="No recent searches" copy="Queries you run in Search & Analyze will appear here in this browser." />
          )}
        </section>
      )}

      {!loading && sectionReady && !error && section === "inputs" && inputHealth && (
        <DataInputsView health={inputHealth} />
      )}

      {modalOpen && <CreateModal
        section={section}
        title={title}
        description={description}
        query={query}
        severity={severity}
        threshold={threshold}
        assignee={assignee}
        panels={panels}
        formError={formError}
        submitting={submitting}
        onClose={() => setModalOpen(false)}
        onSubmit={(event) => void submitCreate(event)}
        setTitle={setTitle}
        setDescription={setDescription}
        setQuery={setQuery}
        setSeverity={setSeverity}
        setThreshold={setThreshold}
        setAssignee={setAssignee}
        setPanels={setPanels}
      />}
    </>
  );
}

function DashboardView({
  dashboards,
  selected,
  results,
  selectedId,
  onSelect,
  onCreate,
}: {
  dashboards: DashboardItem[];
  selected?: DashboardItem;
  results: Record<string, PanelResult>;
  selectedId: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
}) {
  if (!dashboards.length) {
    return <EmptyState title="Start with a dashboard" copy="Add panels with restricted event filters, then save them in MongoDB." action="New dashboard" onClick={onCreate} />;
  }
  return (
    <>
      <div className="dashboard-switcher">
        {dashboards.map((dashboard) => <button key={dashboard._id} className={`dashboard-tab${dashboard._id === selectedId ? " active" : ""}`} onClick={() => onSelect(dashboard._id)}>{dashboard.title}</button>)}
      </div>
      {selected && <>
        <div className="dashboard-description-row"><div><div className="panel-title">{selected.title}</div><div className="panel-subtitle">{selected.description}</div></div><div className="demo-footnote"><Radio size={12} /> Synthetic event data · last 7 days</div></div>
        <div className="dashboard-grid">
          {selected.panels.map((panel, index) => {
            const result = results[`${selected._id}:${panel.id}`];
            const total = result?.total ?? 0;
            return (
              <article className={`panel dashboard-panel visualization-${panel.visualization}`} key={panel.id}>
                <div className="panel-header"><div><div className="panel-title">{panel.title}</div><div className="panel-subtitle">{panel.query || "All indexed events"}</div></div><span className="visualization-tag">{panel.visualization}</span></div>
                <div className="dashboard-panel-content">
                  {panel.visualization === "table" ? (
                    result?.events.length ? <div className="mini-event-list">{result.events.slice(0, 4).map((event) => <div className="mini-event" key={event.eventId}><span className={`severity severity-${event.severity}`}>{event.severity}</span><span>{event.message}</span><small>{event.host}</small></div>)}</div> : <div className="mini-empty">No matching events</div>
                  ) : (
                    <>
                      <div className="panel-metric">{total.toLocaleString()}<span>{panel.visualization === "stat" ? " events" : " matches"}</span></div>
                      {panel.visualization !== "stat" && <div className={`mini-chart ${panel.visualization}`} aria-label={`${panel.visualization} preview`}>
                        {panelBars(total, index).map((height, bar) => <i key={bar} style={{ height }} />)}
                      </div>}
                    </>
                  )}
                  <div className="panel-bottom-note"><span>{result ? `${result.events.length} sample rows loaded` : "Loading panel data"}</span><span>7d</span></div>
                </div>
              </article>
            );
          })}
        </div>
      </>}
    </>
  );
}

function SearchHistoryRow({
  title,
  query,
  timeRange,
  index,
  detail,
  onRun,
}: {
  title: string;
  query: string;
  timeRange: string;
  index: string;
  detail: string;
  onRun: () => void;
}) {
  return (
    <article className="history-row">
      <div className="history-icon"><Search size={14} /></div>
      <div className="history-main"><strong>{title}</strong><code>{query || "All events"}</code><span>{detail}</span></div>
      <div className="history-tags"><span>{timeRange}</span><span>{index}</span></div>
      <button className="button" onClick={onRun}><Play size={12} /> Run search</button>
    </article>
  );
}

function DataInputsView({ health }: { health: InputHealth }) {
  return (
    <>
      <div className="stat-grid">
        <article className="stat-card"><div className="stat-label">Synthetic indexed events</div><div className="stat-value">{health.totalEvents.toLocaleString()}</div><div className="stat-detail">Versioned local fixture set</div></article>
        <article className="stat-card"><div className="stat-label">Indexes</div><div className="stat-value">{health.indexCount}</div><div className="stat-detail">All data is stored locally</div></article>
        <article className="stat-card"><div className="stat-label">Sourcetypes</div><div className="stat-value">{health.sourcetypeCount}</div><div className="stat-detail">Simulated log formats</div></article>
        <article className="stat-card"><div className="stat-label">Ingestion health</div><div className="stat-value"><span className="health-badge"><i className="status-dot" /> Healthy</span></div><div className="stat-detail">Fixture stream · no external sources</div></article>
      </div>
      <div className="two-column">
        <section className="panel">
          <div className="panel-header"><div><div className="panel-title">Indexes &amp; simulated inputs</div><div className="panel-subtitle">Synthetic streams created by the versioned demo seed</div></div><span className="demo-data-chip">DEMO DATA</span></div>
          <div className="index-list">
            {health.ingestion.map((input) => (
              <article className="index-row" key={input.index}>
                <div className="index-symbol"><Database size={15} /></div>
                <div className="index-main"><strong>{input.index}</strong><span>{input.note}</span></div>
                <div className="index-events"><strong>{input.eventCount}</strong><span>events</span></div>
                <div className="health-badge"><i className="status-dot" /> {input.status}</div>
              </article>
            ))}
          </div>
          <div className="panel-footnote"><AlertTriangle size={12} /> No real log sources are connected. This page never ingests external logs.</div>
        </section>
        <section className="panel">
          <div className="panel-header"><div><div className="panel-title">Indexed sourcetypes</div><div className="panel-subtitle">Records available for local search</div></div><span className="tiny">{health.sourcetypeStats.length} types</span></div>
          <div className="sourcetype-list">{health.sourcetypeStats.map((item) => (
            <div className="sourcetype-row" key={item.sourcetype}><span className="source-pill">{item.sourcetype}</span><div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(3, (item.eventCount / health.totalEvents) * 100)}%` }} /></div><strong>{item.eventCount}</strong></div>
          ))}</div>
        </section>
      </div>
      <section className="panel ingestion-note"><div className="panel-title"><Activity size={14} /> Simulated ingestion health</div><p>All source health indicators are illustrative fixture status. No collectors, forwarders, cloud accounts, or external endpoints are configured.</p></section>
    </>
  );
}

function EmptyState({ title, copy, action, onClick }: { title: string; copy: string; action?: string; onClick?: () => void }) {
  return <section className="panel empty-state"><div className="empty-icon"><FolderKanban size={22} /></div><strong>{title}</strong><span>{copy}</span>{action && onClick && <button className="button button-primary empty-action" onClick={onClick}><Plus size={13} /> {action}</button>}</section>;
}

function CreateModal({
  section,
  title,
  description,
  query,
  severity,
  threshold,
  assignee,
  panels,
  formError,
  submitting,
  onClose,
  onSubmit,
  setTitle,
  setDescription,
  setQuery,
  setSeverity,
  setThreshold,
  setAssignee,
  setPanels,
}: {
  section: ManagementSection;
  title: string;
  description: string;
  query: string;
  severity: string;
  threshold: number;
  assignee: string;
  panels: PanelInput[];
  formError: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  setTitle: (value: string) => void;
  setDescription: (value: string) => void;
  setQuery: (value: string) => void;
  setSeverity: (value: string) => void;
  setThreshold: (value: number) => void;
  setAssignee: (value: string) => void;
  setPanels: (updater: (current: PanelInput[]) => PanelInput[]) => void;
}) {
  const isDashboard = section === "dashboards";
  const isAlert = section === "alerts";
  const modalTitle = isDashboard ? "Build a dashboard" : isAlert ? "Create alert rule" : "Open investigation case";

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form className="modal create-record-modal" onSubmit={onSubmit}>
        <div className="modal-head"><h2>{modalTitle}</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={15} /></button></div>
        <div className="modal-body">
          <label className="form-label">{isAlert ? "Rule name" : isDashboard ? "Dashboard name" : "Case title"}<input autoFocus className="form-input" required minLength={2} maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={isAlert ? "e.g. Privileged login failures" : isDashboard ? "e.g. Identity threat overview" : "e.g. Investigate suspicious access"} /></label>
          {!isAlert && <label className="form-label">{isDashboard ? "Description" : "Summary"}<textarea className="form-textarea" maxLength={isDashboard ? 240 : 1000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add context for this local workspace item" /></label>}
          {isDashboard && (
            <div className="panel-builder">
              <div className="builder-heading"><span>Panels</span><button className="button button-quiet" type="button" onClick={() => setPanels((current) => [...current, { title: `Panel ${current.length + 1}`, visualization: "stat", query: "" }])} disabled={panels.length >= 8}><Plus size={12} /> Add panel</button></div>
              {panels.map((panel, index) => (
                <div className="builder-panel" key={`${index}-${panel.title}`}>
                  <div className="builder-panel-title"><strong>Panel {index + 1}</strong>{panels.length > 1 && <button className="icon-button" type="button" aria-label={`Remove panel ${index + 1}`} onClick={() => setPanels((current) => current.filter((_, panelIndex) => panelIndex !== index))}><X size={13} /></button>}</div>
                  <label className="form-label">Panel title<input className="form-input" required minLength={2} maxLength={100} value={panel.title} onChange={(event) => setPanels((current) => current.map((item, panelIndex) => panelIndex === index ? { ...item, title: event.target.value } : item))} /></label>
                  <label className="form-label">Visualization<select className="form-select" value={panel.visualization} onChange={(event) => setPanels((current) => current.map((item, panelIndex) => panelIndex === index ? { ...item, visualization: event.target.value as PanelInput["visualization"] } : item))}>{visualizations.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                  <label className="form-label">Event filter<input className="form-input mono" value={panel.query} onChange={(event) => setPanels((current) => current.map((item, panelIndex) => panelIndex === index ? { ...item, query: event.target.value } : item))} placeholder={'severity="error" AND index="security"'} /></label>
                </div>
              ))}
              <div className="demo-footnote"><SlidersHorizontal size={12} /> Panel filters use the same allow-listed query language as event search.</div>
            </div>
          )}
          {isAlert && <>
            <label className="form-label">Restricted search query<input className="form-input mono" required value={query} onChange={(event) => setQuery(event.target.value)} placeholder={'severity="critical" AND risk_score>=80'} /></label>
            <div className="form-row">
              <label className="form-label">Severity<select className="form-select" value={severity} onChange={(event) => setSeverity(event.target.value)}>{severityOrder.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
              <label className="form-label">Trigger threshold<input className="form-input" type="number" min={1} max={100000} value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} /></label>
            </div>
            <div className="demo-footnote"><BellRing size={12} /> This rule is evaluated locally; it does not send notifications.</div>
          </>}
          {section === "cases" && <>
            <div className="form-row">
              <label className="form-label">Severity<select className="form-select" value={severity} onChange={(event) => setSeverity(event.target.value)}>{severityOrder.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
              <label className="form-label">Assignee<input className="form-input" maxLength={80} value={assignee} onChange={(event) => setAssignee(event.target.value)} /></label>
            </div>
            <div className="demo-footnote"><FolderKanban size={12} /> New cases are local-only; no external messages are sent.</div>
          </>}
          {formError && <div className="inline-error" role="alert">{formError}</div>}
        </div>
        <div className="modal-actions"><button type="button" className="button" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={submitting}>{submitting ? "Saving…" : isDashboard ? "Save dashboard" : isAlert ? "Create rule" : "Open case"}</button></div>
      </form>
    </div>
  );
}
