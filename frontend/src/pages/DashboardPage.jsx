import { useEffect, useState } from "react";
import { getDashboardStats, getReview } from "../api";

function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function DashboardPage({ onOpenReview, onNavigateToReview }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openingId, setOpeningId] = useState(null);

  async function loadStats() {
    setLoading(true);
    setError("");
    try {
      const data = await getDashboardStats();
      setStats(data);
    } catch (err) {
      setError(err.message || "Failed to load dashboard metrics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStats();
    // Live auto-refresh polling every 4 seconds for real-time presentation sync
    const timer = setInterval(async () => {
      try {
        const data = await getDashboardStats();
        setStats(data);
      } catch {
        // Silent background polling
      }
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  async function handleOpen(id) {
    setOpeningId(id);
    try {
      const review = await getReview(id);
      onOpenReview(review);
    } catch {
      setOpeningId(null);
    }
  }

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner" aria-hidden="true" />
        <p className="muted">Gathering repository analytics & health metrics…</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="dashboard-error glass">
        <p className="error-text">{error || "Unable to retrieve dashboard metrics."}</p>
        <button type="button" className="btn-secondary" onClick={loadStats}>
          Retry
        </button>
      </div>
    );
  }

  const {
    total_reviews,
    total_issues,
    high_issues,
    medium_issues,
    low_issues,
    pr_reviews,
    code_reviews,
    health_score,
    categories,
    recent_reviews,
    model_name,
    github_token_configured,
  } = stats;

  const totalSev = high_issues + medium_issues + low_issues || 1;
  const highPct = Math.round((high_issues / totalSev) * 100);
  const medPct = Math.round((medium_issues / totalSev) * 100);
  const lowPct = 100 - highPct - medPct;

  return (
    <div className="dashboard-view">
      {/* SaaS Header */}
      <div className="dashboard-hero">
        <div>
          <div className="dashboard-pill">
            <span className="pulse-indicator" />
            AI Code Guard Active
          </div>
          <h1 className="dashboard-title">Security & Quality Overview</h1>
          <p className="dashboard-subtitle">
            Autonomous vulnerability monitoring across code submissions and GitHub Pull Requests.
          </p>
        </div>
        <div className="dashboard-actions">
          <button type="button" className="btn-secondary" onClick={loadStats}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refresh
          </button>
          <button type="button" className="btn-primary" onClick={onNavigateToReview}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            New Review
          </button>
        </div>
      </div>

      {/* Top Metric Tiles */}
      <div className="kpi-grid">
        <div className="kpi-card glass">
          <div className="kpi-header">
            <span className="kpi-label">Repository Health</span>
            <span className="kpi-grade">
              {health_score >= 80 ? "Grade A" : health_score >= 60 ? "Grade B" : "Action Needed"}
            </span>
          </div>
          <div className="kpi-val-row">
            <span className="kpi-val">{health_score}%</span>
            <div className="health-ring-bar">
              <div
                className="health-ring-fill"
                style={{
                  width: `${health_score}%`,
                  background:
                    health_score >= 80 ? "var(--sev-low)" : health_score >= 60 ? "var(--sev-medium)" : "var(--sev-high)",
                }}
              />
            </div>
          </div>
          <span className="kpi-sub">Calculated from bug severity weighting</span>
        </div>

        <div className="kpi-card glass">
          <div className="kpi-header">
            <span className="kpi-label">Audits Completed</span>
            <span className="kpi-badge-source">{pr_reviews} PRs • {code_reviews} Snippets</span>
          </div>
          <div className="kpi-val-row">
            <span className="kpi-val">{total_reviews}</span>
          </div>
          <span className="kpi-sub">Total code reviews analyzed</span>
        </div>

        <div className="kpi-card glass">
          <div className="kpi-header">
            <span className="kpi-label">Issues Detected</span>
            <span className="kpi-badge-danger">{high_issues} Critical</span>
          </div>
          <div className="kpi-val-row">
            <span className="kpi-val">{total_issues}</span>
          </div>
          <span className="kpi-sub">
            {high_issues} High • {medium_issues} Medium • {low_issues} Low
          </span>
        </div>

        <div className="kpi-card glass">
          <div className="kpi-header">
            <span className="kpi-label">Review Engine</span>
            <span className="kpi-badge-online">Live</span>
          </div>
          <div className="kpi-val-row">
            <span className="kpi-engine-name">{model_name}</span>
          </div>
          <span className="kpi-sub">
            GitHub Token: {github_token_configured ? "Active (5,000 req/h)" : "Unauthenticated"}
          </span>
        </div>
      </div>

      {/* Middle Analytics Grid */}
      <div className="analytics-grid">
        <div className="analytics-card glass">
          <h2 className="card-headline">Vulnerability Categories</h2>
          <p className="card-subtext">Distribution of detected issues across security and logic domains</p>
          <div className="category-bars">
            {categories && categories.length > 0 ? (
              categories.map((cat) => {
                const pct = Math.round((cat.count / (total_issues || 1)) * 100);
                return (
                  <div key={cat.category} className="cat-row">
                    <div className="cat-info">
                      <span className="cat-name">{cat.category}</span>
                      <span className="cat-count">
                        {cat.count} ({pct}%)
                      </span>
                    </div>
                    <div className="cat-track">
                      <div className="cat-fill" style={{ width: `${Math.max(pct, 8)}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="muted">No issues recorded yet.</p>
            )}
          </div>
        </div>

        <div className="analytics-card glass">
          <h2 className="card-headline">Severity Distribution & Automation</h2>
          <p className="card-subtext">Current risk profile across all analyzed repositories</p>

          <div className="stacked-sev-bar" aria-label="Severity breakdown">
            {high_issues > 0 && (
              <div
                className="sev-segment seg-high"
                style={{ width: `${highPct}%` }}
                title={`High: ${high_issues}`}
              />
            )}
            {medium_issues > 0 && (
              <div
                className="sev-segment seg-medium"
                style={{ width: `${medPct}%` }}
                title={`Medium: ${medium_issues}`}
              />
            )}
            {low_issues > 0 && (
              <div
                className="sev-segment seg-low"
                style={{ width: `${lowPct}%` }}
                title={`Low: ${low_issues}`}
              />
            )}
          </div>

          <div className="sev-legend">
            <span className="legend-item">
              <span className="legend-dot dot-red" /> High ({high_issues})
            </span>
            <span className="legend-item">
              <span className="legend-dot dot-yellow" /> Medium ({medium_issues})
            </span>
            <span className="legend-item">
              <span className="legend-dot dot-green" /> Low ({low_issues})
            </span>
          </div>

          <div className="integration-summary-box">
            <div className="int-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              GitHub Webhook Auto-Review
            </div>
            <p className="int-desc">
              Automatic triggers on <code>pull_request: [opened, synchronize]</code> with bot review comments.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Reviews Table */}
      <div className="recent-audits-card glass">
        <div className="recent-header">
          <div>
            <h2 className="card-headline">Recent Security Audits</h2>
            <p className="card-subtext">Latest reviews conducted via Webhook and Manual Workspace</p>
          </div>
        </div>

        <div className="table-responsive">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Target / Details</th>
                <th>Summary Finding</th>
                <th>Issues</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recent_reviews && recent_reviews.length > 0 ? (
                recent_reviews.map((rev) => (
                  <tr key={rev.id}>
                    <td>
                      <span className={`source-pill pill-${rev.source}`}>
                        {rev.source === "pr" ? "GitHub PR" : "Snippet"}
                      </span>
                    </td>
                    <td className="pr-target-cell">
                      {rev.pr_url ? (
                        <a
                          href={rev.pr_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="table-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {rev.pr_url.replace("https://github.com/", "")}
                        </a>
                      ) : (
                        <span className="table-lang">{rev.language || "Code"}</span>
                      )}
                    </td>
                    <td className="summary-cell">
                      <span className="table-summary-text">{rev.summary || "No critical issues detected."}</span>
                    </td>
                    <td>
                      <span className={`issue-tag ${rev.issue_count > 0 ? "has-issues" : "clean"}`}>
                        {rev.issue_count} {rev.issue_count === 1 ? "issue" : "issues"}
                      </span>
                    </td>
                    <td className="date-cell">{formatWhen(rev.created_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="table-action-btn"
                        onClick={() => handleOpen(rev.id)}
                        disabled={openingId === rev.id}
                      >
                        {openingId === rev.id ? "Opening…" : "Inspect Diff →"}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="table-empty">
                    No audits found. Run your first review above!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
