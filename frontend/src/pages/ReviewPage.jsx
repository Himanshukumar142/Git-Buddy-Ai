import { useEffect, useMemo, useState } from "react";
import { createPRReview, createReview } from "../api";
import AIChatDrawer from "../components/AIChatDrawer";
import CodePanel from "../components/CodePanel";
import IssueCard from "../components/IssueCard";

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

const SAMPLE_BUGGY_CODE = `def get_user_records(db_connection, username, role_filter):
    # Retrieve user account details and log activity
    cursor = db_connection.cursor()
    
    # Query without parameterized input
    query = "SELECT * FROM users WHERE username = '" + username + "' AND role = '" + role_filter + "'"
    cursor.execute(query)
    results = cursor.fetchall()
    
    # Unhandled division if total points is zero
    stats = cursor.execute("SELECT score, total FROM user_metrics WHERE username = '" + username + "'").fetchone()
    ratio = stats[0] / stats[1]
    
    # Missing connection close and no exception handling
    return {"results": results, "ratio": ratio}
`;

function sortIssues(issues) {
  return [...issues].sort(
    (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
  );
}

export default function ReviewPage({ loadedReview, openCount }) {
  const [mode, setMode] = useState("code"); // "code" | "pr"
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("Python");
  const [prUrl, setPrUrl] = useState("");
  const [review, setReview] = useState(null);
  const [patches, setPatches] = useState(null);
  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "error" | "success"
  const [error, setError] = useState("");
  const [activeIssueId, setActiveIssueId] = useState(null);
  const [activeFile, setActiveFile] = useState(null);
  const [collapsedFiles, setCollapsedFiles] = useState({});
  const [chatIssue, setChatIssue] = useState(null);

  useEffect(() => {
    if (!loadedReview) return;
    setReview(loadedReview);
    if (loadedReview.source === "pr") {
      setMode("pr");
      setPrUrl(loadedReview.pr_url || "");
      setCode("");
    } else {
      setMode("code");
      setCode(loadedReview.code || "");
      setLanguage(loadedReview.language || "Other");
    }
    setPatches(loadedReview.patches || null);
    if (loadedReview.patches && Object.keys(loadedReview.patches).length > 0) {
      setActiveFile(Object.keys(loadedReview.patches)[0]);
    } else {
      setActiveFile(null);
    }
    setStatus("success");
    setError("");
    setActiveIssueId(null);
  }, [loadedReview, openCount]);

  const issues = useMemo(
    () => (review ? sortIssues(review.issues || []) : []),
    [review]
  );

  const activeIssue = issues.find((issue) => issue.id === activeIssueId) || null;

  // Stats calculation
  const totalCount = issues.length;
  const highCount = issues.filter((i) => i.severity === "high").length;
  const medLowCount = totalCount - highCount;

  // Group issues by file (for PR mode)
  const fileGroups = useMemo(() => {
    if (!review || review.source !== "pr") return null;
    const groups = {};
    issues.forEach((issue) => {
      const file = issue.file || "Other Changes";
      if (!groups[file]) groups[file] = [];
      groups[file].push(issue);
    });
    return groups;
  }, [review, issues]);

  function handleSelectIssue(issue) {
    setActiveIssueId(issue.id);
    if (issue.file) {
      setActiveFile(issue.file);
    }
  }

  function toggleFileCollapse(filename) {
    setCollapsedFiles((prev) => ({
      ...prev,
      [filename]: !prev[filename],
    }));
  }

  async function handleSubmitCode() {
    if (!code.trim()) return;
    setStatus("loading");
    setError("");
    setActiveIssueId(null);
    try {
      const created = await createReview(code, language);
      setReview(created);
      setPatches(null);
      setStatus("success");
    } catch (err) {
      setStatus("error");
      setError(err.message || "Something went wrong.");
    }
  }

  async function handleSubmitPR() {
    const trimmed = prUrl.trim();
    const match = trimmed.match(/^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+\/?$/);
    if (!match) {
      setError("Please enter a valid GitHub pull request URL (e.g. https://github.com/owner/repo/pull/123).");
      return;
    }

    setStatus("loading");
    setError("");
    setActiveIssueId(null);
    try {
      const created = await createPRReview(trimmed);
      setReview(created);
      setPatches(created.patches || null);
      if (created.patches && Object.keys(created.patches).length > 0) {
        setActiveFile(Object.keys(created.patches)[0]);
      }
      setStatus("success");
    } catch (err) {
      setStatus("error");
      setError(err.message || "Failed to review PR.");
    }
  }

  function handleStartNew() {
    setReview(null);
    setPatches(null);
    setStatus("idle");
    setError("");
    setActiveIssueId(null);
    setActiveFile(null);
  }

  function handleTryExample() {
    setMode("code");
    setCode(SAMPLE_BUGGY_CODE);
    setLanguage("Python");
    setStatus("idle");
    setError("");
  }

  function applyFeedback(updated) {
    setReview((current) => {
      if (!current) return current;
      return {
        ...current,
        issues: current.issues.map((issue) =>
          issue.id === updated.id ? { ...issue, feedback: updated.feedback } : issue
        ),
      };
    });
  }

  const readOnly = status === "success" && review !== null;

  return (
    <div className="review-page">
      {!readOnly && (
        <header className="hero">
          <h1 className="hero-headline">Catch bugs before your reviewer does</h1>
          <p className="hero-subtext">
            Instant senior-level feedback on logic flaws, security vulnerabilities, and missing error handlers.
          </p>
          <div className="hero-chips">
            <span className="chip">
              <span className="chip-dot dot-red" />
              Bugs
            </span>
            <span className="chip">
              <span className="chip-dot dot-cyan" />
              Security
            </span>
            <span className="chip">
              <span className="chip-dot dot-green" />
              Error handling
            </span>
          </div>
        </header>
      )}

      <div className="workspace">
        <CodePanel
          mode={mode}
          onModeChange={(newMode) => {
            setMode(newMode);
            setError("");
          }}
          code={code}
          language={language}
          onLanguageChange={setLanguage}
          onCodeChange={setCode}
          prUrl={prUrl}
          onPrUrlChange={setPrUrl}
          readOnly={readOnly}
          reviewSource={review ? review.source : mode}
          patches={patches}
          activeFile={activeFile}
          issues={issues}
          activeLine={activeIssue ? activeIssue.line : null}
          loading={status === "loading"}
          onSubmitCode={handleSubmitCode}
          onSubmitPR={handleSubmitPR}
          onNewReview={handleStartNew}
        />

        <section className="panel glass results-panel" aria-label="Review Results">
          <div className="results-inner">
            {status === "idle" && (
              <div className="empty-state">
                <div className="empty-illustration" aria-hidden="true">
                  <div className="illus-card">
                    <div className="illus-header">
                      <span className="dot dot-red" />
                      <span className="dot dot-yellow" />
                      <span className="dot dot-green" />
                    </div>
                    <div className="illus-line w-80" />
                    <div className="illus-line w-60" />
                    <div className="illus-line w-90" />
                    <div className="illus-badge" />
                  </div>
                </div>
                <h2>Awaiting inspection</h2>
                <p>
                  Paste code on the left or enter a public GitHub PR link. High-confidence issues will appear here.
                </p>
                <button
                  type="button"
                  className="btn-secondary try-example-btn"
                  onClick={handleTryExample}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                  Try an example
                </button>
              </div>
            )}

            {status === "loading" && (
              <div className="loading-state">
                <div className="loading-spinner" aria-hidden="true" />
                <p className="loading-message">Reviewing your code, this can take 10-20 seconds</p>
                <div className="skeleton-grid">
                  <div className="skeleton-card">
                    <div className="skeleton-line short" />
                    <div className="skeleton-line wide" />
                    <div className="skeleton-line medium" />
                  </div>
                  <div className="skeleton-card">
                    <div className="skeleton-line short" />
                    <div className="skeleton-line wide" />
                    <div className="skeleton-line medium" />
                  </div>
                </div>
              </div>
            )}

            {status === "error" && (
              <div className="error-state">
                <div className="error-icon" aria-hidden="true">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                </div>
                <h2>Review could not complete</h2>
                <p className="error-text">{error}</p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={mode === "pr" ? handleSubmitPR : handleSubmitCode}
                >
                  Retry
                </button>
              </div>
            )}

            {status === "success" && review && (
              <div className="success-state">
                {review.source === "pr" && review.pr_url && (
                  <div className="pr-banner">
                    <span className="pr-banner-label">Pull Request:</span>
                    <a
                      href={review.pr_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pr-banner-link"
                    >
                      {review.pr_url}
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </a>
                  </div>
                )}

                <div className="stat-tiles">
                  <div className="stat-tile">
                    <div className="stat-label">Total Issues</div>
                    <div className="stat-value">{totalCount}</div>
                  </div>
                  <div className="stat-tile">
                    <div className="stat-label">
                      <span className="dot dot-red" />
                      High Severity
                    </div>
                    <div className="stat-value">{highCount}</div>
                  </div>
                  <div className="stat-tile">
                    <div className="stat-label">
                      <span className="dot dot-yellow" />
                      Medium / Low
                    </div>
                    <div className="stat-value">{medLowCount}</div>
                  </div>
                </div>

                <div className="summary-section">
                  <h3 className="section-title">Summary</h3>
                  <p className="summary-body">{review.summary || "No critical issues detected."}</p>
                </div>

                <div className="issues-section">
                  <h3 className="section-title">Findings</h3>

                  {review.source === "pr" && fileGroups ? (
                    <div className="file-groups">
                      {Object.entries(fileGroups).map(([filename, groupIssues]) => {
                        const isCollapsed = Boolean(collapsedFiles[filename]);
                        return (
                          <div key={filename} className="file-group">
                            <button
                              type="button"
                              className="file-group-header"
                              onClick={() => toggleFileCollapse(filename)}
                              aria-expanded={!isCollapsed}
                            >
                              <div className="file-group-title">
                                <svg
                                  className={`file-chevron ${isCollapsed ? "is-collapsed" : ""}`}
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <polyline points="6 9 12 15 18 9" />
                                </svg>
                                <span className="file-name">{filename}</span>
                              </div>
                              <span className="file-issue-count">
                                {groupIssues.length} {groupIssues.length === 1 ? "issue" : "issues"}
                              </span>
                            </button>

                            {!isCollapsed && (
                              <div className="file-issues-list">
                                {groupIssues.map((issue) => (
                                  <IssueCard
                                    key={issue.id}
                                    issue={issue}
                                    selected={issue.id === activeIssueId}
                                    onSelect={handleSelectIssue}
                                    onFeedback={applyFeedback}
                                    onOpenChat={setChatIssue}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="issue-list">
                      {issues.map((issue) => (
                        <IssueCard
                          key={issue.id}
                          issue={issue}
                          selected={issue.id === activeIssueId}
                          onSelect={handleSelectIssue}
                          onFeedback={applyFeedback}
                          onOpenChat={setChatIssue}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* AI Interactive Chat Drawer */}
      {chatIssue && (
        <AIChatDrawer
          issue={chatIssue}
          onClose={() => setChatIssue(null)}
        />
      )}
    </div>
  );
}
