const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

export function getToken() {
  return localStorage.getItem("codereview_token");
}

export function setToken(token) {
  if (token) {
    localStorage.setItem("codereview_token", token);
  } else {
    localStorage.removeItem("codereview_token");
  }
}

export function getActiveOrgId() {
  return localStorage.getItem("codereview_org_id");
}

export function setActiveOrgId(orgId) {
  if (orgId) {
    localStorage.setItem("codereview_org_id", String(orgId));
  } else {
    localStorage.removeItem("codereview_org_id");
  }
}

async function request(path, options = {}) {
  let response;
  const token = getToken();
  const orgId = getActiveOrgId();

  const authHeaders = {};
  if (token) {
    authHeaders["Authorization"] = `Bearer ${token}`;
  }
  if (orgId) {
    authHeaders["X-Organization-Id"] = String(orgId);
  }

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error("Could not reach the server. Is the backend running?");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data && data.error ? data.error : "Request failed.";
    throw new Error(message);
  }
  return data;
}

// ─── Reviews & Dashboard ──────────────────────────────────────────────────────

export function createReview(code, language) {
  return request("/reviews/", {
    method: "POST",
    body: JSON.stringify({ code, language }),
  });
}

export function createPRReview(pr_url) {
  return request("/reviews/from-pr/", {
    method: "POST",
    body: JSON.stringify({ pr_url }),
  });
}

export function listReviews() {
  return request("/reviews/");
}

export function getDashboardStats() {
  return request("/stats/");
}

export function getReview(id) {
  return request(`/reviews/${id}/`);
}

export function sendFeedback(issueId, feedback) {
  return request(`/issues/${issueId}/feedback/`, {
    method: "POST",
    body: JSON.stringify({ feedback }),
  });
}

export function chatWithIssueAI(issueId, question, history = []) {
  return request(`/issues/${issueId}/chat/`, {
    method: "POST",
    body: JSON.stringify({ question, history }),
  });
}

// ─── GitHub Repositories & 1-Click Webhooks ──────────────────────────────────

export function listUserRepos() {
  return request("/repos/");
}

export function toggleRepoWebhook(owner, repo, enable, webhook_id = null) {
  return request("/repos/webhook/toggle/", {
    method: "POST",
    body: JSON.stringify({ owner, repo, enable, webhook_id }),
  });
}

// ─── Authentication & Multi-Tenancy ──────────────────────────────────────────

export function getGitHubAuthUrl() {
  return request("/auth/github/url/");
}

export function exchangeGitHubCode(code) {
  return request("/auth/github/callback/", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function loginDemo(username = "developer") {
  return request("/auth/demo-login/", {
    method: "POST",
    body: JSON.stringify({ username }),
  });
}

export function getCurrentUser() {
  return request("/auth/me/");
}

export function listOrganizations() {
  return request("/organizations/");
}

export function createOrganization(name) {
  return request("/organizations/", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}
