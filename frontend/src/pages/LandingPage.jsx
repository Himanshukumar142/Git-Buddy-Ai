import { useState } from "react";
import { useAuth } from "../context/AuthContext";

export default function LandingPage() {
  const { loginWithGitHub, loginWithDemo, authError } = useAuth();
  const [activeFeatureTab, setActiveFeatureTab] = useState("diff");

  return (
    <div className="landing-page-root">
      {/* Landing Navbar */}
      <header className="landing-navbar-wrapper">
        <nav className="landing-navbar glass" aria-label="Landing Navigation">
          <div className="landing-nav-brand">
            <svg
              className="brand-logo"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="url(#landing-grad)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="landing-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6D5BFF" />
                  <stop offset="100%" stopColor="#1FB6D4" />
                </linearGradient>
              </defs>
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
              <polyline points="2 12 12 17 22 12" />
            </svg>
            <span className="landing-brand-text">CodeReview AI</span>
            <span className="saas-tier-badge">ENTERPRISE</span>
          </div>

          <div className="landing-nav-links">
            <a href="#features" className="landing-nav-link">Features</a>
            <a href="#preview" className="landing-nav-link">Live Preview</a>
            <a href="#workflow" className="landing-nav-link">Workflow</a>
          </div>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="btn-demo-pill"
              onClick={() => loginWithDemo("guest_developer")}
              title="Test the dashboard instantly without GitHub login"
            >
              ⚡ 1-Click Demo
            </button>

            <button
              type="button"
              className="btn-landing-github"
              onClick={loginWithGitHub}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span>Sign in with GitHub</span>
            </button>
          </div>
        </nav>
      </header>

      {/* Hero Section */}
      <section className="landing-hero">
        <div className="landing-badge-pill">
          <span className="pulse-indicator" />
          <span>Next-Gen Code Security • Powered by Gemini 3.5 Flash</span>
        </div>

        <h1 className="landing-hero-title">
          Automate Your Code Reviews. <br />
          <span className="gradient-text">Ship Flawless Software.</span>
        </h1>

        <p className="landing-hero-subtitle">
          Connect your GitHub repositories in seconds. Get deep security audits,
          real-time PR bot comments, and auto-generated unit tests before merging into production.
        </p>

        <div className="landing-hero-cta-group">
          <button
            type="button"
            className="btn-hero-primary"
            onClick={loginWithGitHub}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <span>Continue with GitHub</span>
          </button>

          <button
            type="button"
            className="btn-hero-secondary"
            onClick={() => loginWithDemo("lead_architect")}
          >
            <span>⚡ Open Live Demo Dashboard</span>
            <span className="arrow-icon">→</span>
          </button>
        </div>

        {/* Multi-Account & Incognito helper note */}
        <div className="landing-cta-switch-hint">
          <span className="hint-pill">MULTI-USER READY</span>
          <span className="hint-text">
            Any GitHub account can sign in! To sign in with a different GitHub account on this PC,{" "}
            <a
              href="https://github.com/logout"
              target="_blank"
              rel="noopener noreferrer"
              className="landing-switch-link"
            >
              Log out of GitHub.com ↗
            </a>{" "}
            or open in an <strong>Incognito Window (Ctrl+Shift+N)</strong>.
          </span>
        </div>

        {authError && (
          <div className="landing-error-notice">
            <span>{authError}</span>
          </div>
        )}

        {/* Social Proof Bar */}
        <div className="landing-proof-bar">
          <div className="proof-item">
            <span className="proof-val">99.4%</span>
            <span className="proof-label">Accuracy Score</span>
          </div>
          <div className="proof-divider" />
          <div className="proof-item">
            <span className="proof-val">&lt; 3.5s</span>
            <span className="proof-label">PR Review Latency</span>
          </div>
          <div className="proof-divider" />
          <div className="proof-item">
            <span className="proof-val">OWASP Top 10</span>
            <span className="proof-label">Security Rules Checked</span>
          </div>
          <div className="proof-divider" />
          <div className="proof-item">
            <span className="proof-val">Multi-Tenant</span>
            <span className="proof-label">Workspaces & Teams</span>
          </div>
        </div>
      </section>

      {/* Interactive Mockup Preview */}
      <section id="preview" className="landing-preview-section">
        <div className="landing-preview-frame glass">
          <div className="frame-window-bar">
            <div className="frame-dots">
              <span className="frame-dot red" />
              <span className="frame-dot yellow" />
              <span className="frame-dot green" />
            </div>
            <div className="frame-title">
              <span>PR #24: fix(auth): sanitize user credentials & SQL parameters</span>
            </div>
            <div className="frame-tabs">
              <button
                type="button"
                className={`frame-tab-btn ${activeFeatureTab === "diff" ? "is-active" : ""}`}
                onClick={() => setActiveFeatureTab("diff")}
              >
                Diff Audit
              </button>
              <button
                type="button"
                className={`frame-tab-btn ${activeFeatureTab === "ai" ? "is-active" : ""}`}
                onClick={() => setActiveFeatureTab("ai")}
              >
                AI Findings (3)
              </button>
            </div>
          </div>

          <div className="frame-body">
            {activeFeatureTab === "diff" ? (
              <div className="mockup-code-diff">
                <div className="mockup-line line-del">
                  <span className="line-num">13</span>
                  <span className="line-sign">-</span>
                  <span className="line-text">query = "SELECT * FROM users WHERE username = '" + username + "'"</span>
                </div>
                <div className="mockup-line line-add">
                  <span className="line-num">13</span>
                  <span className="line-sign">+</span>
                  <span className="line-text">query = "SELECT * FROM users WHERE username = %s"</span>
                </div>
                <div className="mockup-line line-add">
                  <span className="line-num">14</span>
                  <span className="line-sign">+</span>
                  <span className="line-text">cursor.execute(query, [username])</span>
                </div>
                <div className="mockup-line line-normal">
                  <span className="line-num">15</span>
                  <span className="line-sign"> </span>
                  <span className="line-text">results = cursor.fetchall()</span>
                </div>

                <div className="mockup-floating-issue glass sev-high">
                  <div className="issue-pill-row">
                    <span className="badge sev-high">HIGH</span>
                    <span className="category">SQL Injection Risk</span>
                    <span className="line-tag">Line 13</span>
                  </div>
                  <p className="mockup-issue-desc">
                    User input concatenated directly into SQL statement allows authentication bypass.
                  </p>
                  <div className="mockup-issue-actions">
                    <span className="mockup-status-check">✅ Fix Verified by Gemini</span>
                    <span className="mockup-time-badge">Just now</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mockup-ai-findings">
                <div className="finding-row glass">
                  <span className="badge sev-high">HIGH</span>
                  <span className="finding-title">Potential SQL Injection vulnerability</span>
                  <span className="finding-file">auth/services.py:13</span>
                </div>
                <div className="finding-row glass">
                  <span className="badge sev-medium">MEDIUM</span>
                  <span className="finding-title">Unhandled ZeroDivisionError in user metrics ratio</span>
                  <span className="finding-file">metrics/calculator.py:19</span>
                </div>
                <div className="finding-row glass">
                  <span className="badge sev-low">LOW</span>
                  <span className="finding-title">Database cursor leak: missing context manager</span>
                  <span className="finding-file">db/connection.py:42</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4 Feature Pillars */}
      <section id="features" className="landing-features-section">
        <div className="section-head-center">
          <span className="section-eyebrow">Enterprise Capabilities</span>
          <h2 className="section-main-title">Everything You Need to Ship with Confidence</h2>
          <p className="section-main-desc">Built for fast-moving engineering teams who cannot afford critical production bugs.</p>
        </div>

        <div className="features-grid">
          <div className="feature-card glass">
            <div className="feature-icon-box purple">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <h3 className="feature-title">Zero-Day & Vulnerability Detection</h3>
            <p className="feature-desc">
              Detects SQL Injection, XSS, exposed API secrets, and broken authorization models with 99%+ confidence.
            </p>
          </div>

          <div className="feature-card glass">
            <div className="feature-icon-box cyan">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            </div>
            <h3 className="feature-title">1-Click GitHub Webhook Automation</h3>
            <p className="feature-desc">
              No complex CI/CD setup or terminal commands. Toggle on any repository to instantly start automated PR audits.
            </p>
          </div>

          <div className="feature-card glass">
            <div className="feature-icon-box blue">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
            <h3 className="feature-title">Multi-Tenant Workspaces & Teams</h3>
            <p className="feature-desc">
              Isolate repos, analytics, and audit logs per company or squad with role-based team management.
            </p>
          </div>

          <div className="feature-card glass">
            <div className="feature-icon-box green">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </div>
            <h3 className="feature-title">Interactive AI Issue Assistant</h3>
            <p className="feature-desc">
              Ask follow-up questions directly on findings, generate PyTest/Jest unit tests, and refactor code in real time.
            </p>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section id="workflow" className="landing-workflow-section">
        <div className="section-head-center">
          <span className="section-eyebrow">How It Works</span>
          <h2 className="section-main-title">Set Up in 60 Seconds</h2>
        </div>

        <div className="workflow-steps-row">
          <div className="workflow-step-col glass">
            <span className="workflow-num">01</span>
            <h4>Connect Your GitHub</h4>
            <p>Sign in with your GitHub account. Select repositories with a single click.</p>
          </div>

          <div className="workflow-connector">→</div>

          <div className="workflow-step-col glass">
            <span className="workflow-num">02</span>
            <h4>Open a Pull Request</h4>
            <p>Our webhook triggers Gemini 3.5 Flash to inspect your modified unified diffs.</p>
          </div>

          <div className="workflow-connector">→</div>

          <div className="workflow-step-col glass">
            <span className="workflow-num">03</span>
            <h4>Merge with Confidence</h4>
            <p>Actionable review comments and suggested fixes are posted directly to your PR.</p>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="landing-bottom-cta glass">
        <div className="cta-content">
          <h2>Ready to Supercharge Your Engineering Workflow?</h2>
          <p>Join developers using CodeReview AI to catch critical bugs before production.</p>
          <div className="cta-buttons">
            <button
              type="button"
              className="btn-hero-primary"
              onClick={loginWithGitHub}
            >
              Get Started with GitHub
            </button>
            <button
              type="button"
              className="btn-hero-secondary"
              onClick={() => loginWithDemo("guest_developer")}
            >
              Try Interactive Demo
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <p>© 2026 CodeReview AI • Engineered with Django, React, Vite & Google GenAI</p>
      </footer>
    </div>
  );
}
