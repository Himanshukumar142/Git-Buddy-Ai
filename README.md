# CodeReview AI

AI-powered code reviewer with a modern glassmorphism UI. Paste your code or provide a public GitHub Pull Request URL to get instant, senior-level feedback on bugs, security vulnerabilities, and missing error handlers.

---

## Features

- **Code Review**: Paste code snippets in Python, JavaScript, Java, C++, PHP, and more.
- **GitHub PR Review**: Enter any public PR URL (e.g. `https://github.com/owner/repo/pull/123`) to analyze the diffs across modified files.
- **GitHub Webhook + Auto-Comment**: Automatically reviews any newly opened or updated Pull Request and posts formatted review comments directly back to the GitHub PR discussion.
- **Diff Inspector**: Colored unified diff view with added/deleted line tracking and issue line highlighting.
- **Modern Glassmorphism UI**: High-contrast, dark-mode glass panels, subtle edge gradients, and accessible interactive elements.
- **Review History**: Browse previous code and pull request analyses and inspect full reports.
- **Issue Feedback**: Vote helpful/unhelpful on individual findings to refine reviewer ratings.

---

## Prerequisites

- **Python**: 3.11 or newer
- **Node.js**: 18 or newer
- **Gemini API Key**: from [Google AI Studio](https://aistudio.google.com/)
- **GitHub Token (Optional)**: Personal Access Token from GitHub to increase rate limits (60 requests/hr unauthenticated $\rightarrow$ 5,000 requests/hr).

---

## Backend Setup

### Windows (PowerShell)

```powershell
cd backend
py -3 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Open `backend\.env` and configure your keys:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
# Optional: add a GitHub token to avoid 403 rate limits on PR reviews
GITHUB_TOKEN=your_github_token_here
DB_ENGINE=sqlite
```

Then run the migrations and start the Django server:

```powershell
python manage.py migrate
python manage.py runserver
```

The API will be available at `http://localhost:8000/api`.

### macOS / Linux

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Open `backend/.env`, set `GEMINI_API_KEY` (and optionally `GITHUB_TOKEN`), then:

```bash
python manage.py migrate
python manage.py runserver
```

---

## Frontend Setup

Open a second terminal window:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## GitHub Webhook & Auto-Comment Setup (Full Automation)

To make GitHub automatically trigger a code review and post comments on newly opened PRs:

1. **Expose your local server to the internet** (in a separate terminal):
   ```bash
   npx localtunnel --port 8000
   ```
   *(Or use ngrok: `ngrok http 8000`)*
   Copy the public URL generated (e.g. `https://cool-panda-42.loca.lt`).

2. **Add the Webhook in your GitHub Repository**:
   - Go to your repository on GitHub $\rightarrow$ **Settings** $\rightarrow$ **Webhooks** $\rightarrow$ **Add webhook**.
   - **Payload URL**: `https://<your-tunnel-url>/api/webhooks/github/`
   - **Content type**: `application/json`
   - **Which events?**: Select **"Let me select individual events"** and check **Pull requests**.
   - Click **Add webhook**.

3. **Ensure `GITHUB_TOKEN` has write permissions**:
   - In `backend/.env`, your `GITHUB_TOKEN` must have the `repo` scope to post comments back to the PR.
   - When a PR is opened or updated, CodeReview AI automatically analyzes the diffs, creates a review record in your database, and posts a formatted markdown comment directly on the PR!

---

## Switching to MySQL (Optional)

1. Create a MySQL database (e.g. `code_review_ai`).
2. In `backend/.env`, set:
   ```env
   DB_ENGINE=mysql
   DB_NAME=code_review_ai
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_HOST=127.0.0.1
   DB_PORT=3306
   ```
3. Run migrations and restart:
   ```bash
   python manage.py migrate
   python manage.py runserver
   ```

---

## Troubleshooting

- **CORS Error**: Ensure frontend runs at `http://localhost:5173` and backend runs at `http://localhost:8000`.
- **GitHub Rate Limit (403)**: Unauthenticated requests to GitHub's public API are limited to 60 requests per hour per IP. Add `GITHUB_TOKEN=ghp_...` to `backend/.env` to get 5,000 requests per hour.
- **Private PR (404)**: Only public repositories are supported without repository-scoped tokens.
- **Gemini Rate Limit (429)**: The frontend displays "AI review failed. Please try again." Check your Google AI Studio quota and retry.
