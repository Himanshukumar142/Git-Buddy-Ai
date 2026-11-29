import { useState } from "react";
import Background from "./components/Background";
import OrgSwitcher from "./components/OrgSwitcher";
import { useAuth } from "./context/AuthContext";
import DashboardPage from "./pages/DashboardPage";
import HistoryPage from "./pages/HistoryPage";
import LandingPage from "./pages/LandingPage";
import ReviewPage from "./pages/ReviewPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [tab, setTab] = useState("dashboard"); // "dashboard" | "review" | "history" | "settings"
  const [loadedReview, setLoadedReview] = useState(null);
  const [openCount, setOpenCount] = useState(0);

  const {
    user,
    activeOrg,
    loading,
    loginWithGitHub,
    loginWithDemo,
    logout,
    authError,
    setAuthError,
  } = useAuth();

  function openReview(review) {
    setLoadedReview(review);
    setOpenCount((count) => count + 1);
    setTab("review");
  }

  function handleNewReview() {
    setLoadedReview(null);
    setTab("review");
  }

  if (loading) {
    return (
      <>
        <Background />
        <div className="dashboard-loading" style={{ height: "100vh" }}>
          <div className="loading-spinner" aria-hidden="true" />
          <p className="muted">Authenticating workspace & session…</p>
        </div>
      </>
    );
  }

  // If user is not authenticated, show professional SaaS Landing Page
  if (!user) {
    return (
      <>
        <Background />
        <LandingPage />
      </>
    );
  }

  const userAvatar =
    user?.profile?.avatar_url ||
    (user?.username
      ? `https://api.dicebear.com/7.x/identicon/svg?seed=${user.username}`
      : null);

  return (
    <>
      <Background />
      <div className="app-container">
        {/* Global Auth Alert Banner if needed */}
        {authError && (
          <div className="auth-alert-banner">
            <div className="auth-alert-content">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{authError}</span>
            </div>
            <button
              type="button"
              className="auth-alert-close"
              onClick={() => setAuthError(null)}
              aria-label="Dismiss alert"
            >
              ✕
            </button>
          </div>
        )}

        {/* SaaS Top Navigation Bar */}
        <header className="navbar-wrapper">
          <nav className="navbar glass" aria-label="Main Navigation">
            <div className="nav-left">
              <button
                type="button"
                className="brand-btn"
                onClick={() => setTab("dashboard")}
              >
                <svg
                  className="brand-logo"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="url(#brand-grad)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="brand-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#6D5BFF" />
                      <stop offset="100%" stopColor="#1FB6D4" />
                    </linearGradient>
                  </defs>
                  <polygon points="12 2 2 7 12 12 22 7 12 2" />
                  <polyline points="2 17 12 22 22 17" />
                  <polyline points="2 12 12 17 22 12" />
                </svg>
                <span className="brand-name">CodeReview AI</span>
              </button>

              {/* Multi-Tenant Organization Switcher */}
              <div className="nav-divider" />
              <OrgSwitcher />
            </div>

            <div className="tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "dashboard"}
                className={`tab-btn ${tab === "dashboard" ? "is-active" : ""}`}
                onClick={() => setTab("dashboard")}
              >
                <svg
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
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
                Overview
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === "review"}
                className={`tab-btn ${tab === "review" ? "is-active" : ""}`}
                onClick={() => setTab("review")}
              >
                <svg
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
                  <polyline points="16 18 22 12 16 6" />
                  <polyline points="8 6 2 12 8 18" />
                </svg>
                Audit Workspace
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === "history"}
                className={`tab-btn ${tab === "history" ? "is-active" : ""}`}
                onClick={() => setTab("history")}
              >
                <svg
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
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                History
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === "settings"}
                className={`tab-btn ${tab === "settings" ? "is-active" : ""}`}
                onClick={() => setTab("settings")}
              >
                <svg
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
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                Integrations
              </button>
            </div>

            <div className="nav-right">
              {/* GitHub OAuth & User Profile Section */}
              {user ? (
                <div className="user-profile-menu">
                  {userAvatar && (
                    <img
                      src={userAvatar}
                      alt={user.username}
                      className="user-nav-avatar"
                    />
                  )}
                  <span className="user-nav-name">
                    {user.first_name || user.username}
                  </span>
                  <button
                    type="button"
                    className="user-logout-btn"
                    onClick={logout}
                    title="Sign Out"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                  </button>
                </div>
              ) : (
                <div className="auth-actions-group">
                  <button
                    type="button"
                    className="btn-github-oauth"
                    onClick={loginWithGitHub}
                    title="Sign in with your GitHub account"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                    </svg>
                    Sign in with GitHub
                  </button>

                  <button
                    type="button"
                    className="btn-demo-oauth"
                    onClick={() => loginWithDemo("developer")}
                    title="1-Click Demo Login for quick testing"
                  >
                    Demo
                  </button>
                </div>
              )}

              <button
                type="button"
                className="btn-primary-sm"
                onClick={handleNewReview}
              >
                + Audit Code
              </button>
            </div>
          </nav>
        </header>

        {/* View Routing - re-renders when activeOrg changes */}
        <main className="main-content" key={activeOrg?.id || "default"}>
          {tab === "dashboard" && (
            <DashboardPage
              onOpenReview={openReview}
              onNavigateToReview={handleNewReview}
            />
          )}

          <div className={tab === "review" ? "tab-pane" : "tab-pane is-hidden"}>
            <ReviewPage loadedReview={loadedReview} openCount={openCount} />
          </div>

          {tab === "history" && <HistoryPage onOpen={openReview} />}

          {tab === "settings" && <SettingsPage />}
        </main>
      </div>
    </>
  );
}
