import { useState } from "react";
import { sendFeedback } from "../api";

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ThumbsUpIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
    </svg>
  );
}

function ThumbsDownIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3" />
    </svg>
  );
}

export default function IssueCard({ issue, selected, onSelect, onFeedback, onOpenChat }) {
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function handleCopy(e) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(issue.suggested_fix);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard write failures
    }
  }

  async function vote(e, feedback) {
    e.stopPropagation();
    onSelect(issue);
    if (saving || issue.feedback === feedback) return;
    setSaving(true);
    setError("");
    try {
      const updated = await sendFeedback(issue.id, feedback);
      onFeedback(updated);
    } catch (err) {
      setError(err.message || "Failed to save feedback.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article
      className={`issue-card glass sev-${issue.severity}${selected ? " is-selected" : ""}`}
      onClick={() => onSelect(issue)}
    >
      <div className="issue-meta">
        <span className={`badge sev-${issue.severity}`}>{issue.severity}</span>
        <span className="category">{issue.category}</span>
        {issue.file && <span className="file-tag">{issue.file}</span>}
        <span className="line-tag">
          {issue.line ? `Line ${issue.line}` : "General"}
        </span>
      </div>

      <h3 className="problem">{issue.problem}</h3>

      <div className="detail">
        <span className="detail-label">Why it matters</span>
        <p className="detail-text">{issue.why_it_matters}</p>
      </div>

      <div className="fix-wrapper">
        <div className="fix-header">
          <span className="detail-label">Suggested fix</span>
          <button
            type="button"
            className={`btn-copy ${copied ? "is-copied" : ""}`}
            onClick={handleCopy}
            aria-label="Copy suggested fix"
          >
            {copied ? (
              <>
                <CheckIcon />
                <span>Copied</span>
              </>
            ) : (
              <>
                <CopyIcon />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
        <pre className="fix">{issue.suggested_fix}</pre>
      </div>

      <div className="card-bottom-actions">
        {onOpenChat && (
          <button
            type="button"
            className="btn-ask-ai"
            onClick={(e) => {
              e.stopPropagation();
              onOpenChat(issue);
            }}
            title="Chat with AI about this bug, generate tests, or explain the fix"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            <span>Ask AI</span>
          </button>
        )}

        <div className="thumbs">
          <button
            type="button"
            className={`thumb ${issue.feedback === "up" ? "is-on" : ""}`}
            aria-label="Helpful"
            aria-pressed={issue.feedback === "up"}
            disabled={saving}
            onClick={(e) => vote(e, "up")}
          >
            <ThumbsUpIcon />
          </button>
          <button
            type="button"
            className={`thumb ${issue.feedback === "down" ? "is-on" : ""}`}
            aria-label="Not helpful"
            aria-pressed={issue.feedback === "down"}
            disabled={saving}
            onClick={(e) => vote(e, "down")}
          >
            <ThumbsDownIcon />
          </button>
          {error && <span className="thumb-error">{error}</span>}
        </div>
      </div>
    </article>
  );
}
