import os
import re
import ssl

import requests
import urllib3

# Suppress InsecureRequestWarning when fallback is triggered for dev environments
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# ── Windows SSL Fix ──────────────────────────────────────────────────────────
# Inject Windows Certificate Store so that corporate proxies / VPNs /
# antivirus tools with self-signed certs don't block api.github.com calls.
try:
    import truststore
    truststore.inject_into_ssl()
except ImportError:
    pass
# ─────────────────────────────────────────────────────────────────────────────


def _safe_github_request(method: str, url: str, **kwargs) -> requests.Response:
    """
    Executes a GitHub API request. If an SSLError occurs due to self-signed certs
    injected by local proxy / antivirus, automatically retries once with verify=False.
    """
    try:
        return requests.request(method, url, **kwargs)
    except requests.exceptions.SSLError:
        return requests.request(method, url, verify=False, **kwargs)

SKIP_EXTENSIONS = frozenset(
    {
        ".lock",
        ".min.js",
        ".min.css",
        ".png",
        ".jpg",
        ".jpeg",
        ".gif",
        ".svg",
        ".ico",
        ".woff",
        ".woff2",
        ".ttf",
        ".eot",
        ".otf",
        ".pdf",
        ".zip",
        ".tar",
        ".gz",
        ".map",
    }
)

SKIP_PREFIXES = (
    "node_modules/",
    "dist/",
    "build/",
    "vendor/",
    ".yarn/",
    "coverage/",
    ".next/",
    "__pycache__/",
)

SKIP_FILENAMES = frozenset(
    {
        "package-lock.json",
        "yarn.lock",
        "pnpm-lock.yaml",
        "composer.lock",
        "Gemfile.lock",
        "Pipfile.lock",
        "poetry.lock",
        "bun.lockb",
    }
)

MAX_FILES = 8
MAX_PATCH_CHARS = 8_000
MAX_LINE_LENGTH = 500  # lines longer than this suggest minified content


def fetch_pr_files(pr_url: str, token: str | None = None) -> list[dict]:
    """
    Fetch reviewable file patches from a public or private GitHub pull request.
    Returns a list of {"filename": str, "patch": str}.
    Raises ValueError with a user-readable message on expected errors.
    """
    match = re.fullmatch(
        r"https://github\.com/([^/]+)/([^/]+)/pull/(\d+)/?",
        pr_url.strip(),
    )
    if not match:
        raise ValueError(
            "Invalid GitHub PR URL. Expected: https://github.com/owner/repo/pull/123"
        )
    owner, repo, number = match.group(1), match.group(2), match.group(3)

    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    effective_token = (token or os.getenv("GITHUB_TOKEN", "")).strip()
    if effective_token:
        headers["Authorization"] = f"Bearer {effective_token}"

    # Collect raw files from the GitHub API (paginate up to 60 raw entries).
    raw_files: list[dict] = []
    for page in (1, 2):
        resp = _safe_github_request(
            "GET",
            f"https://api.github.com/repos/{owner}/{repo}/pulls/{number}/files",
            headers=headers,
            params={"per_page": 30, "page": page},
            timeout=20,
        )
        if resp.status_code == 404:
            raise ValueError("PR not found or repository is private.")
        if resp.status_code == 403:
            raise ValueError(
                "GitHub rate limit reached. "
                "Add GITHUB_TOKEN to backend/.env to increase it."
            )
        resp.raise_for_status()
        batch: list[dict] = resp.json()
        raw_files.extend(batch)
        if len(batch) < 30:
            break

    result: list[dict] = []
    for f in raw_files:
        if len(result) >= MAX_FILES:
            break

        filename: str = f.get("filename", "")
        patch: str = f.get("patch") or ""

        if not patch:
            continue  # binary file or diff too large (GitHub omits the patch field)

        if os.path.basename(filename) in SKIP_FILENAMES:
            continue

        if any(filename.startswith(prefix) for prefix in SKIP_PREFIXES):
            continue

        _, ext = os.path.splitext(filename)
        if ext.lower() in SKIP_EXTENSIONS:
            continue

        # Skip likely-minified content (any single line is unreasonably long).
        if any(len(line) > MAX_LINE_LENGTH for line in patch.splitlines()):
            continue

        result.append({"filename": filename, "patch": patch[:MAX_PATCH_CHARS]})

    return result


def post_pr_comment(
    owner: str, repo: str, pull_number: int, comment_markdown: str, token: str | None = None
) -> dict:
    """
    Posts a review comment to the specified pull request.
    Uses user's OAuth token if provided, otherwise falls back to GITHUB_TOKEN in backend/.env.
    """
    effective_token = (token or os.getenv("GITHUB_TOKEN", "")).strip()
    if not effective_token:
        raise ValueError("GitHub token is required to post automated comments.")

    url = f"https://api.github.com/repos/{owner}/{repo}/issues/{pull_number}/comments"
    headers = {
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {effective_token}",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    resp = _safe_github_request("POST", url, headers=headers, json={"body": comment_markdown}, timeout=20)
    if resp.status_code == 404:
        raise ValueError("PR not found or token has insufficient repository access.")
    if resp.status_code == 403:
        raise ValueError("GitHub token lacks write permissions to post comments (requires 'repo' scope).")
    resp.raise_for_status()
    return resp.json()


def format_review_markdown(summary: str, issues: list[dict]) -> str:
    """
    Formats the AI review results into clean GitHub Flavored Markdown.
    """
    lines = [
        "## 🤖 CodeReview AI Report",
        "",
        f"**Summary:** {summary}",
        "",
    ]

    if not issues:
        lines.append("🎉 **No critical bugs, security risks, or missing error handling found!**")
        return "\n".join(lines)

    lines.append(f"### ⚠️ Identified Findings ({len(issues)}):")
    lines.append("")

    for idx, issue in enumerate(issues, start=1):
        sev = issue.get("severity", "medium").upper()
        cat = issue.get("category", "General")
        file = issue.get("file") or "General"
        line_num = issue.get("line")
        line_str = f"Line {line_num}" if line_num else "File-level"

        badge_emoji = "🔴" if sev == "HIGH" else "🟡" if sev == "MEDIUM" else "🟢"

        lines.append(f"#### {badge_emoji} {idx}. `{sev}` [{cat}] — `{file}` ({line_str})")
        lines.append(f"**Problem:** {issue.get('problem', '')}")
        lines.append("")
        lines.append(f"> **Why it matters:** {issue.get('why_it_matters', '')}")
        lines.append("")

        suggested_fix = issue.get("suggested_fix", "").strip()
        if suggested_fix:
            lines.append("<details><summary><b>Suggested Fix</b></summary>")
            lines.append("")
            lines.append("```")
            lines.append(suggested_fix)
            lines.append("```")
            lines.append("</details>")
            lines.append("")

    lines.append("---")
    lines.append("*Automated review generated by [CodeReview AI](http://localhost:5173)*")
    return "\n".join(lines)

