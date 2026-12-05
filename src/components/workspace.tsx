"use client";

import {
  BellRing,
  ChevronRight,
  CircleHelp,
  Database,
  History,
  PanelsTopLeft,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import EventExplorer from "@/components/event-explorer";
import ManagementWorkspace from "@/components/management-workspace";
import { fetchJson } from "@/lib/client-api";

type ViewKey = "search" | "dashboards" | "alerts" | "cases" | "history" | "inputs";
type Summary = {
  totalEvents: number;
  indexCount: number;
  sourcetypeCount: number;
  indexes: string[];
  sourcetypes: string[];
};
type SearchPreset = { name?: string; query: string; timeRange: string; index: string };

const navigation: { key: ViewKey; label: string; icon: typeof Search }[] = [
  { key: "search", label: "Search & Analyze", icon: Search },
  { key: "dashboards", label: "Dashboards", icon: PanelsTopLeft },
  { key: "alerts", label: "Alerts", icon: BellRing },
  { key: "cases", label: "Notable findings", icon: ShieldAlert },
  { key: "history", label: "Search history", icon: History },
  { key: "inputs", label: "Data inputs", icon: Database },
];

const viewLabels: Record<ViewKey, string> = {
  search: "Search & Analyze",
  dashboards: "Dashboards",
  alerts: "Alerts",
  cases: "Notable findings",
  history: "Search history",
  inputs: "Data inputs",
};

export default function Workspace() {
  const [view, setView] = useState<ViewKey>("search");
  const [summary, setSummary] = useState<Summary>({ totalEvents: 0, indexCount: 0, sourcetypeCount: 0, indexes: [], sourcetypes: [] });
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [serviceError, setServiceError] = useState("");
  const [counts, setCounts] = useState({ alerts: 0, cases: 0 });
  const [requestedSearch, setRequestedSearch] = useState<SearchPreset | null>(null);
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshSummary = useCallback(async () => {
    try {
      const [health, alerts, cases] = await Promise.all([
        fetchJson<Summary & { status: string }>("/api/health"),
        fetchJson<{ alerts: unknown[] }>("/api/alerts"),
        fetchJson<{ cases: unknown[] }>("/api/cases"),
      ]);
      setServiceError("");
      setSummary(health);
      setCounts({ alerts: alerts.alerts.length, cases: cases.cases.length });
    } catch (error) {
      setServiceError(error instanceof Error ? error.message : "Unable to connect to the local demo data store.");
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refreshSummary(); }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshKey, refreshSummary]);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    setSummaryLoading(true);
    setRefreshKey((key) => key + 1);
    window.setTimeout(() => setNotice(""), 3_800);
  }, []);

  const loadSearch = useCallback((preset: SearchPreset) => {
    setRequestedSearch(preset);
    setView("search");
  }, []);
  const clearRequestedSearch = useCallback(() => setRequestedSearch(null), []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">s</div>
          <div className="brand-copy"><div className="brand-name">splunk&gt;</div><div className="brand-edition">Enterprise · Security</div></div>
        </div>
        <div className="workspace-label">Security operations</div>
        <nav className="nav-list" aria-label="Workspace navigation">
          {navigation.map(({ key, label, icon: Icon }) => (
            <button key={key} className={"nav-item" + (view === key ? " active" : "")} onClick={() => setView(key)} aria-current={view === key ? "page" : undefined}>
              <span className="nav-icon"><Icon size={15} strokeWidth={1.8} /></span><span className="nav-label">{label}</span>
              {key === "alerts" && counts.alerts > 0 && <span className="nav-count">{counts.alerts}</span>}
              {key === "cases" && counts.cases > 0 && <span className="nav-count">{counts.cases}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-note"><div className="demo-note-title"><span className="demo-dot" /> Demo environment</div><p>Synthetic security events only. No external log sources are connected.</p></div>
          <div className="sidebar-user"><div className="avatar">SA</div><div><div>Security analyst</div><div className="user-role">Local workspace</div></div></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="crumbs"><span>Security operations</span><ChevronRight size={12} /><span className="crumb-current">{viewLabels[view]}</span></div>
          <div className="top-actions">
            <div className={"connection-pill" + (serviceError ? " connection-error" : "")} title={serviceError || "MongoDB local demo database"}>
              <span className={"status-dot" + (serviceError ? " status-dot-error" : "")} />
              {summaryLoading ? "Connecting to demo data" : serviceError ? "Data service unavailable" : "Local demo data"}
            </div>
            <button className="top-icon" onClick={() => { setSummaryLoading(true); setRefreshKey((key) => key + 1); }} aria-label="Refresh data" title="Refresh data"><RefreshCw size={14} /></button>
            <span className="top-separator" />
            <button className="top-icon" aria-label="Help" title="About this local demo"><CircleHelp size={15} /></button>
            <button className="top-icon" aria-label="Settings" title="Local demo settings"><Settings size={14} /></button>
          </div>
        </header>

        <div className="content">
          {view === "search" ? (
            <EventExplorer
              indexes={summary.indexes}
              sourcetypes={summary.sourcetypes}
              requestedSearch={requestedSearch}
              onSearchLoaded={clearRequestedSearch}
              onNotice={showNotice}
            />
          ) : (
            <ManagementWorkspace
              section={view}
              onNotice={showNotice}
              onSearchLoad={loadSearch}
            />
          )}
          {view === "search" && summaryLoading && <div className="page-loading">Connecting to MongoDB fixture index…</div>}
        </div>
      </main>
      {notice && <div className="notice" role="status">{notice}</div>}
    </div>
  );
}
