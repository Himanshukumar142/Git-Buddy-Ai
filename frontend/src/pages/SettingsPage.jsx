import { useState, useEffect } from "react";
import { listUserRepos, toggleRepoWebhook } from "../api";
import { useAuth } from "../context/AuthContext";

export default function SettingsPage() {
  const { user, loginWithGitHub } = useAuth();
  const [repos, setRepos] = useState([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoError, setRepoError] = useState("");
  const [search, setSearch] = useState("");
  const [togglingRepo, setTogglingRepo] = useState(null);
  const [actionSuccess, setActionSuccess] = useState("");
  const [copied, setCopied] = useState(false);

  const webhookUrl = `${window.location.origin}/api/webhooks/github/`;

  useEffect(() => {
    if (user) {
      loadRepos();
    }
  }, [user]);

  async function loadRepos() {
    setLoadingRepos(true);
    setRepoError("");
    try {
      const data = await listUserRepos();
      setRepos(data.repositories || []);
    } catch (err) {
      setRepoError(err.message || "Failed to load GitHub repositories.");
    } finally {
      setLoadingRepos(false);
    }
  }

  async function handleToggleWebhook(repo) {
    const isEnabling = !repo.webhook_active;
    setTogglingRepo(repo.id);
    setActionSuccess("");
    setRepoError("");

    try {
      const res = await toggleRepoWebhook(
        repo.owner,
        repo.name,
        isEnabling,
        repo.webhook_id
      );

      setRepos((prev) =>
        prev.map((r) =>
          r.id === repo.id
            ? {
                ...r,
                webhook_active: isEnabling,
                webhook_id: res.webhook_id || null,
              }
            : r
        )
      );

      setActionSuccess(
        isEnabling
          ? `🎉 AI Code Review successfully enabled on ${repo.full_name}!`
          : `AI Webhook removed from ${repo.full_name}.`
      );
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err) {
      setRepoError(err.message || "Failed to update webhook on GitHub.");
    } finally {
      setTogglingRepo(null);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore copy error
    }
  }

  const filteredRepos = repos.filter(
    (r) =>
      r.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (r.description && r.description.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="settings-view">
      <div className="settings-header">
        <h1 className="settings-title">Integrations & Repository Hub</h1>
        <p className="settings-subtitle">
          Connect your GitHub repositories with 1-click automated AI reviews, manage webhooks, and configure runtime environments.
        </p>
      </div>

      {actionSuccess && (
        <div className="repo-success-toast glass">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* SECTION 1: 1-Click Repositories Hub */}
      <div className="repo-hub-container glass">
        <div className="repo-hub-header">
          <div>
            <div className="repo-hub-badge">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                <path d="M9 18c-4.51 2-5-2-7-2" />
              </svg>
              <span>1-Click Connected Repositories</span>
            </div>
            <h2 className="repo-hub-title">Your GitHub Repositories</h2>
            <p className="repo-hub-desc">
              Toggle any repository on to automatically review Pull Requests and post AI findings directly onto PRs.
            </p>
          </div>

          {user && (
            <div className="repo-search-wrap">
              <input
                type="text"
                placeholder="Search your repos..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="repo-search-input"
              />
              <button
                type="button"
                className="btn-refresh-repos"
                onClick={loadRepos}
                disabled={loadingRepos}
                title="Refresh Repositories from GitHub"
              >
                ↻
              </button>
            </div>
          )}
        </div>

        {!user ? (
          <div className="repo-oauth-prompt">
            <div className="repo-prompt-content">
              <h3>Connect your GitHub Account</h3>
              <p>Sign in with GitHub to view all your repositories and enable AI code review with a single click.</p>
              <button
                type="button"
                className="btn-github-oauth"
                onClick={loginWithGitHub}
              >
                Sign in with GitHub
              </button>
            </div>
          </div>
        ) : loadingRepos ? (
          <div className="repos-loading-state">
            <span className="dot-pulse" />
            <span>Fetching your repositories from GitHub API...</span>
          </div>
        ) : repoError ? (
          <div className="repos-error-state">
            <p>{repoError}</p>
            <button type="button" className="btn-retry-repos" onClick={loadRepos}>
              Try Again
            </button>
          </div>
        ) : filteredRepos.length === 0 ? (
          <div className="repos-empty-state">
            <p>No repositories found matching "{search}".</p>
          </div>
        ) : (
          <div className="repo-cards-grid">
            {filteredRepos.map((repo) => {
              const isToggling = togglingRepo === repo.id;
              return (
                <div key={repo.id} className={`repo-card glass ${repo.webhook_active ? "is-active" : ""}`}>
                  <div className="repo-card-top">
                    <div className="repo-name-group">
                      <span className="repo-name" title={repo.full_name}>
                        {repo.full_name}
                      </span>
                      <span className={`repo-visibility-tag ${repo.private ? "is-private" : "is-public"}`}>
                        {repo.private ? "Private" : "Public"}
                      </span>
                    </div>

                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="repo-external-link"
                      title="Open on GitHub"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </a>
                  </div>

                  <p className="repo-desc">
                    {repo.description || "No description provided."}
                  </p>

                  <div className="repo-card-footer">
                    <div className="repo-meta-row">
                      <span className="repo-meta-item">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="6" y1="3" x2="6" y2="15" />
                          <circle cx="18" cy="6" r="3" />
                          <circle cx="6" cy="18" r="3" />
                          <path d="M18 9a9 9 0 0 1-9 9" />
                        </svg>
                        {repo.default_branch}
                      </span>
                      {repo.stars > 0 && (
                        <span className="repo-meta-item">
                          ⭐ {repo.stars}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className={`btn-repo-toggle ${repo.webhook_active ? "is-enabled" : "is-disabled"}`}
                      onClick={() => handleToggleWebhook(repo)}
                      disabled={isToggling}
                    >
                      {isToggling ? (
                        <span>Updating...</span>
                      ) : repo.webhook_active ? (
                        <>
                          <span className="status-dot-green" />
                          <span>AI Active</span>
                        </>
                      ) : (
                        <>
                          <span>⚡ Enable AI</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: Manual Webhook & Environment System Settings */}
      <div className="settings-grid">
        {/* Manual Webhook Configuration Card */}
        <div className="settings-card glass">
          <div className="card-top-row">
            <div className="card-icon-title">
              <div className="service-icon github-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
                </svg>
              </div>
              <div>
                <h2 className="card-headline">Manual Webhook Configuration</h2>
                <span className="card-subtext">For self-hosted repositories or on-premise GitHub Enterprise</span>
              </div>
            </div>
          </div>

          <div className="webhook-url-box">
            <label className="input-label" htmlFor="webhook-input">
              Webhook Endpoint Payload URL
            </label>
            <div className="url-copy-row">
              <input
                id="webhook-input"
                type="text"
                readOnly
                value={webhookUrl}
                className="url-field"
              />
              <button
                type="button"
                className={`btn-copy-lg ${copied ? "is-copied" : ""}`}
                onClick={handleCopy}
              >
                {copied ? "Copied!" : "Copy URL"}
              </button>
            </div>
            <p className="field-hint">
              When running locally, use your ngrok or localtunnel HTTPS URL (e.g. <code>https://ellamae-unrescuable-dani.ngrok-free.dev/api/webhooks/github/</code>).
            </p>
          </div>

          <div className="setup-steps-list">
            <div className="step-item">
              <span className="step-num">1</span>
              <p>GitHub Repo $\rightarrow$ <b>Settings</b> $\rightarrow$ <b>Webhooks</b> $\rightarrow$ <b>Add webhook</b>.</p>
            </div>
            <div className="step-item">
              <span className="step-num">2</span>
              <p>Set <b>Payload URL</b> to your public URL and <b>Content type</b> to <code>application/json</code>.</p>
            </div>
            <div className="step-item">
              <span className="step-num">3</span>
              <p>Select <b>Let me select individual events</b> $\rightarrow$ check <b>Pull requests</b>.</p>
            </div>
          </div>
        </div>

        {/* AI & Infrastructure Environment */}
        <div className="settings-card glass">
          <div className="card-top-row">
            <div className="card-icon-title">
              <div className="service-icon ai-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="12 2 2 7 12 12 22 7 12 2" />
                  <polyline points="2 17 12 22 22 17" />
                  <polyline points="2 12 12 17 22 12" />
                </svg>
              </div>
              <div>
                <h2 className="card-headline">System Architecture</h2>
                <span className="card-subtext">Active LLM inference & security engines</span>
              </div>
            </div>
          </div>

          <div className="config-list">
            <div className="config-row">
              <span className="config-key">Active Model</span>
              <span className="config-val-pill">gemini-3.5-flash (Google GenAI)</span>
            </div>
            <div className="config-row">
              <span className="config-key">AI Chat Assistant</span>
              <span className="config-val-pill">Interactive Issue Architect (Active)</span>
            </div>
            <div className="config-row">
              <span className="config-key">Multi-Tenancy</span>
              <span className="config-val-pill">Workspace-Isolated DB & Stats</span>
            </div>
            <div className="config-row">
              <span className="config-key">GitHub OAuth Client</span>
              <span className="config-val-pill">Configured (Client ID: Ov23li3...)</span>
            </div>
            <div className="config-row">
              <span className="config-key">Database Engine</span>
              <span className="config-val-pill">SQLite / MySQL Compatible</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
