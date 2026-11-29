import { useEffect, useMemo, useRef } from "react";
import DiffViewer from "./DiffViewer";

const LANGUAGES = ["Python", "JavaScript", "Java", "C++", "PHP", "Other"];
const LINE_HEIGHT = 23;

function severityByLine(issues) {
  const rank = { high: 3, medium: 2, low: 1 };
  const map = {};
  (issues || []).forEach((issue) => {
    if (!issue.line) return;
    const current = map[issue.line];
    if (!current || rank[issue.severity] > rank[current]) {
      map[issue.line] = issue.severity;
    }
  });
  return map;
}

export default function CodePanel({
  mode,
  onModeChange,
  code,
  language,
  onLanguageChange,
  onCodeChange,
  prUrl,
  onPrUrlChange,
  readOnly,
  reviewSource,
  patches,
  activeFile,
  issues,
  activeLine,
  loading,
  onSubmitCode,
  onSubmitPR,
  onNewReview,
}) {
  const scrollRef = useRef(null);
  const lineRefs = useRef({});
  const lines = (code || "").split("\n");
  const longest = lines.reduce((max, line) => Math.max(max, line.length), 20);
  const highlights = useMemo(() => severityByLine(issues), [issues]);

  useEffect(() => {
    const row = lineRefs.current[activeLine];
    if (!row) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "center",
    });
  }, [activeLine]);

  // When review is loaded in PR mode, show the DiffViewer
  if (readOnly && reviewSource === "pr") {
    const currentPatch = (patches && activeFile ? patches[activeFile] : null) ||
      (patches && Object.values(patches)[0]) || "";
    const currentFilename = activeFile || (patches ? Object.keys(patches)[0] : "Patch");

    return (
      <section className="panel glass code-panel" aria-label="Pull Request Diff">
        <div className="panel-head">
          <div className="head-title-wrap">
            <span className="dot-group">
              <span className="dot dot-red" />
              <span className="dot dot-yellow" />
              <span className="dot dot-green" />
            </span>
            <span className="head-title">Diff Inspector</span>
          </div>
          <button type="button" className="btn-secondary" onClick={onNewReview}>
            New review
          </button>
        </div>
        <div className="code-scroll-container">
          <DiffViewer
            filename={currentFilename}
            patch={currentPatch}
            activeLine={activeLine}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="panel glass code-panel" aria-label="Code Input">
      <div className="panel-head">
        {readOnly ? (
          <div className="head-title-wrap">
            <span className="dot-group">
              <span className="dot dot-red" />
              <span className="dot dot-yellow" />
              <span className="dot dot-green" />
            </span>
            <span className="head-badge">{language || "Code"}</span>
          </div>
        ) : (
          <div className="mode-toggle-group" role="tablist" aria-label="Input Mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "code"}
              className={`mode-toggle-btn ${mode === "code" ? "is-active" : ""}`}
              onClick={() => onModeChange("code")}
              disabled={loading}
            >
              Paste code
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "pr"}
              className={`mode-toggle-btn ${mode === "pr" ? "is-active" : ""}`}
              onClick={() => onModeChange("pr")}
              disabled={loading}
            >
              GitHub PR
            </button>
          </div>
        )}

        <div className="head-actions">
          {readOnly ? (
            <button type="button" className="btn-secondary" onClick={onNewReview}>
              New review
            </button>
          ) : mode === "code" ? (
            <div className="field-inline">
              <label htmlFor="language-select" className="sr-only">
                Language
              </label>
              <select
                id="language-select"
                className="select-custom"
                value={language}
                disabled={loading}
                onChange={(e) => onLanguageChange(e.target.value)}
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      </div>

      {mode === "pr" && !readOnly ? (
        <div className="pr-input-container">
          <div className="pr-box">
            <div className="pr-icon-wrapper" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="18" r="3" />
                <circle cx="6" cy="6" r="3" />
                <path d="M13 6h3a2 2 0 0 1 2 2v7" />
                <line x1="6" y1="9" x2="6" y2="21" />
              </svg>
            </div>
            <label htmlFor="pr-url-input" className="pr-label">
              Pull Request URL
            </label>
            <input
              id="pr-url-input"
              type="url"
              className="pr-url-input"
              placeholder="https://github.com/owner/repo/pull/123"
              value={prUrl}
              disabled={loading}
              onChange={(e) => onPrUrlChange(e.target.value)}
            />
            <p className="pr-note">Works with public repositories.</p>
            <button
              type="button"
              className="btn-primary pr-submit-btn"
              onClick={onSubmitPR}
              disabled={loading || !prUrl.trim()}
            >
              {loading ? "Fetching & reviewing…" : "Review pull request"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="code-scroll-container" ref={scrollRef}>
            {readOnly ? (
              <div className="code-block" style={{ minWidth: `${longest + 8}ch` }}>
                {lines.map((line, index) => {
                  const number = index + 1;
                  const severity = highlights[number];
                  const active = activeLine === number;
                  const className = [
                    "code-line",
                    severity ? `sev-${severity}` : "",
                    active ? "is-active" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <div
                      key={number}
                      className={className}
                      ref={(node) => {
                        lineRefs.current[number] = node;
                      }}
                    >
                      <span className="ln">{number}</span>
                      <code className="code-text">{line || " "}</code>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="editor-grid" style={{ minWidth: `${longest + 8}ch` }}>
                <div className="gutter" aria-hidden="true">
                  {lines.map((_, index) => (
                    <span className="ln" key={index + 1}>
                      {index + 1}
                    </span>
                  ))}
                </div>
                <label className="sr-only" htmlFor="code-input">
                  Code to review
                </label>
                <textarea
                  id="code-input"
                  value={code}
                  wrap="off"
                  spellCheck={false}
                  disabled={loading}
                  placeholder="Paste your code here..."
                  style={{ height: Math.max(lines.length, 18) * LINE_HEIGHT }}
                  onChange={(e) => onCodeChange(e.target.value)}
                />
              </div>
            )}
          </div>

          {!readOnly && (
            <div className="panel-footer">
              <span className="code-char-count">
                {code.length.toLocaleString()} / 15,000 characters
              </span>
              <button
                type="button"
                className="btn-primary"
                onClick={onSubmitCode}
                disabled={loading || !code.trim()}
              >
                {loading ? "Reviewing…" : "Review code"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
