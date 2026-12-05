export default function Home() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">s</div><div><div className="brand-name">splunk&gt;</div><div className="brand-edition">Enterprise · Security</div></div></div>
        <div className="workspace-label">Security operations</div>
        <nav className="nav-list" aria-label="Workspace navigation">
          {["⌕  Search & Analyze", "▥  Dashboards", "◉  Alerts", "◇  Notable findings", "▤  Search history", "▦  Data inputs"].map((item, index) => <button className={`nav-item${index === 0 ? " active" : ""}`} key={item}>{item}</button>)}
        </nav>
        <div className="sidebar-bottom"><div className="demo-note"><div className="demo-note-title"><span className="demo-dot" /> Demo environment</div><p>Synthetic security events only. No external log sources are connected.</p></div></div>
      </aside>
      <main className="main-area">
        <header className="topbar"><div className="crumbs"><span>Security operations</span><span>›</span><span className="crumb-current">Search &amp; Analyze</span></div><div className="connection-pill"><span className="status-dot" /> Local demo data</div></header>
        <div className="content">
          <div className="page-heading"><div><div className="eyebrow">Search &amp; Analyze</div><h1>Security event explorer</h1><p className="heading-subtitle">A local Splunk-inspired console for synthetic security events.</p></div><button className="button button-primary">＋ &nbsp; New search</button></div>
          <section className="stat-grid"><article className="stat-card"><div className="stat-label">Events in selected time</div><div className="stat-value">18,426</div><div className="stat-detail">Synthetic demo events</div></article><article className="stat-card"><div className="stat-label">Indexes</div><div className="stat-value">5</div><div className="stat-detail">Local fixture index</div></article><article className="stat-card"><div className="stat-label">Sourcetypes</div><div className="stat-value">8</div><div className="stat-detail">Simulated log formats</div></article><article className="stat-card"><div className="stat-label">Data sources</div><div className="stat-value">0 <span className="stat-trend">external</span></div><div className="stat-detail">No live connections</div></article></section>
          <section className="panel"><div className="search-composer"><span className="search-icon">⌕</span><input className="search-input" placeholder={'severity="error" AND index="security"'} aria-label="Search query" /><select className="select-control" aria-label="Time range"><option>Last 24 hours</option></select><button className="button button-primary">▶ &nbsp; Search</button></div><div className="search-help">Restricted filters · <code>field=&quot;value&quot; AND field&gt;=number</code></div></section>
          <section className="panel section-spacer"><div className="results-toolbar"><div className="results-count">Event preview <span>· synthetic fixtures</span></div><span className="tiny">No external logs connected</span></div><div className="event-table-wrap"><table className="event-table"><thead><tr><th>Time</th><th>Severity</th><th>Source type</th><th>Index</th><th>Event</th></tr></thead><tbody><tr className="event-row"><td className="event-time">19:42:18</td><td><span className="severity severity-error">error</span></td><td><span className="source-pill">auth.log</span></td><td className="mono">security</td><td>Repeated failed sign-in for account svc-backup</td></tr><tr className="event-row"><td className="event-time">19:41:52</td><td><span className="severity severity-warning">warning</span></td><td><span className="source-pill">nginx:access</span></td><td className="mono">web</td><td>Request rate threshold exceeded on /api/v2/session</td></tr></tbody></table></div></section>
        </div>
      </main>
    </div>
  );
}
