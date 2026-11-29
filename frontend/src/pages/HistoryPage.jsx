import { useEffect, useMemo, useState } from "react";
import { getReview, listReviews } from "../api";

function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function HistoryPage({ onOpen }) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [openingId, setOpeningId] = useState(null);
  const [search, setSearch] = useState("");
  const [filterSource, setFilterSource] = useState("all"); // "all" | "pr" | "code"

  useEffect(() => {
    let cancelled = false;

    async function load(showSpinner = true) {
      if (showSpinner) {
        setStatus("loading");
        setError("");
      }
      try {
        const reviews = await listReviews();
        if (!cancelled) {
          setItems(reviews);
          setStatus("ready");
        }
      } catch (err) {
        if (!cancelled && showSpinner) {
          setStatus("error");
          setError(err.message || "Could not load history.");
        }
      }
    }

    load(true);
    // Background polling every 4 seconds so newly webhook-reviewed PRs appear in real time
    const timer = setInterval(() => {
      load(false);
    }, 4000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  async function openItem(id) {
    setOpeningId(id);
    setError("");
    try {
      const review = await getReview(id);
      onOpen(review);
    } catch (err) {
      setError(err.message || "Could not open that review.");
      setOpeningId(null);
    }
  }

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filterSource !== "all" && item.source !== filterSource) {
        return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const inSummary = (item.summary || "").toLowerCase().includes(q);
      const inPr = (item.pr_url || "").toLowerCase().includes(q);
      const inLang = (item.language || "").toLowerCase().includes(q);
      return inSummary || inPr || inLang;
    });
  }, [items, filterSource, search]);

  const prCount = items.filter((i) => i.source === "pr").length;
  const codeCount = items.filter((i) => i.source === "code").length;

  return (
    <section className="history-section" aria-label="Past Reviews">
      <div className="history-header">
        <div>
          <h1 className="history-title">Audit Log & History</h1>
          <p className="history-subtitle">Complete chronological record of all repository and code inspections.</p>
        </div>
      </div>

      {/* SaaS Filter & Search Toolbar */}
      <div className="history-toolbar glass">
        <div className="history-filter-tabs">
          <button
            type="button"
            className={`filter-tab ${filterSource === "all" ? "is-active" : ""}`}
            onClick={() => setFilterSource("all")}
          >
            All Audits ({items.length})
          </button>
          <button
            type="button"
            className={`filter-tab ${filterSource === "pr" ? "is-active" : ""}`}
            onClick={() => setFilterSource("pr")}
          >
            GitHub PRs ({prCount})
          </button>
          <button
            type="button"
            className={`filter-tab ${filterSource === "code" ? "is-active" : ""}`}
            onClick={() => setFilterSource("code")}
          >
            Code Snippets ({codeCount})
          </button>
        </div>

        <div className="history-search-wrap">
          <svg className="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="history-search-input"
            placeholder="Search by repository, finding, or keyword…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="clear-search-btn"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {status === "loading" && (
        <div className="history-empty">
          <p className="muted">Loading audit records…</p>
        </div>
      )}

      {status === "error" && (
        <div className="history-empty">
          <p className="error-text">{error}</p>
        </div>
      )}

      {status === "ready" && filteredItems.length === 0 && (
        <div className="history-empty glass">
          <p className="muted">
            {search || filterSource !== "all"
              ? "No reviews match your search or filter."
              : "No reviews recorded yet. Run a code or PR review to get started."}
          </p>
        </div>
      )}

      <div className="history-list">
        {filteredItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className="history-card glass"
            onClick={() => openItem(item.id)}
            disabled={openingId === item.id}
          >
            <div className="history-card-top">
              <div className="history-badges">
                <span className={`source-badge badge-${item.source === "pr" ? "pr" : "code"}`}>
                  {item.source === "pr" ? "GitHub PR" : "Snippet"}
                </span>
                {item.language && <span className="lang-pill">{item.language}</span>}
              </div>
              <span className="history-time">{formatWhen(item.created_at)}</span>
            </div>

            {item.pr_url && <div className="history-pr-url">{item.pr_url}</div>}

            <p className="history-summary">{item.summary || "No critical issues detected."}</p>

            <div className="history-card-footer">
              <span className={`issue-tag ${item.issue_count > 0 ? "has-issues" : "clean"}`}>
                {item.issue_count === 1 ? "1 issue" : `${item.issue_count} issues`}
              </span>
              <span className="history-open-action">
                {openingId === item.id ? "Opening…" : "Inspect Full Report →"}
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
