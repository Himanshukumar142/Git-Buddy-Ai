import hashlib
import hmac
import logging
import os
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests
from django.contrib.auth.models import User
from django.db.models import Count
from django.shortcuts import get_object_or_404, render
from django.utils.text import slugify
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.response import Response
from rest_framework.views import APIView

from .auth import resolve_tenant
from .models import (
    ApiToken,
    Issue,
    Organization,
    OrganizationMember,
    Review,
    UserProfile,
)
from .serializers import (
    IssueSerializer,
    OrganizationSerializer,
    ReviewListSerializer,
    ReviewSerializer,
    UserSerializer,
)
from .services.gemini import chat_about_issue, review_code
from .services.github import (
    _safe_github_request,
    fetch_pr_files,
    format_review_markdown,
    post_pr_comment,
)

logger = logging.getLogger(__name__)

MAX_CODE_LENGTH = 15000
VALID_SEVERITY = {"high", "medium", "low"}
AI_ERROR = {"error": "AI review failed. Please try again."}


def clean_issue(raw, total_lines):
    """Return a cleaned issue dict or None if the issue should be dropped."""
    if not isinstance(raw, dict):
        return None

    severity = raw.get("severity")
    if severity not in VALID_SEVERITY:
        return None

    raw_confidence = raw.get("confidence")
    if isinstance(raw_confidence, bool):
        return None
    try:
        confidence = int(raw_confidence)
    except (TypeError, ValueError):
        return None
    if confidence < 80:
        return None
    if confidence > 100:
        confidence = 100

    raw_line = raw.get("line")
    if isinstance(raw_line, bool) or raw_line is None:
        line = None
    else:
        try:
            line = int(raw_line)
        except (TypeError, ValueError):
            line = None
    if line is not None and (line < 1 or line > total_lines):
        line = None

    category = raw.get("category")
    problem = raw.get("problem")
    why_it_matters = raw.get("why_it_matters")
    suggested_fix = raw.get("suggested_fix")
    texts = (category, problem, why_it_matters, suggested_fix)
    if not all(isinstance(v, str) and v.strip() for v in texts):
        return None

    return {
        "line": line,
        "severity": severity,
        "category": category.strip()[:50],
        "problem": problem.strip(),
        "why_it_matters": why_it_matters.strip(),
        "suggested_fix": suggested_fix.strip(),
        "confidence": confidence,
    }


class GitHubAuthUrlView(APIView):
    """
    Returns the GitHub OAuth authorize URL for front-end redirect.
    """

    def get(self, request):
        client_id = os.getenv("GITHUB_CLIENT_ID", "").strip()
        redirect_uri = request.query_params.get(
            "redirect_uri", "http://localhost:5173/auth/callback"
        )
        scope = "read:user,user:email,repo"

        if not client_id:
            return Response(
                {
                    "url": None,
                    "client_id_configured": False,
                    "message": "GITHUB_CLIENT_ID not configured in backend/.env",
                }
            )

        auth_url = (
            f"https://github.com/login/oauth/authorize?"
            f"client_id={client_id}&redirect_uri={redirect_uri}&scope={scope}&prompt=consent"
        )
        return Response({"url": auth_url, "client_id_configured": True})


class GitHubOAuthCallbackView(APIView):
    """
    Exchanges temporary OAuth code for access token, fetches profile from GitHub,
    creates/updates User & Organization, and returns session token.
    """

    def post(self, request):
        code = request.data.get("code")
        if not code:
            return Response({"error": "Missing code parameter."}, status=400)

        client_id = os.getenv("GITHUB_CLIENT_ID", "").strip()
        client_secret = os.getenv("GITHUB_CLIENT_SECRET", "").strip()

        if not client_id or not client_secret:
            return Response(
                {
                    "error": "GitHub OAuth not configured on server (missing GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET in backend/.env)."
                },
                status=500,
            )

        token_url = "https://github.com/login/oauth/access_token"
        headers = {"Accept": "application/json"}
        token_data = {
            "client_id": client_id,
            "client_secret": client_secret,
            "code": code,
        }

        try:
            token_resp = _safe_github_request(
                "POST", token_url, headers=headers, json=token_data, timeout=15
            )
            token_json = token_resp.json()
        except Exception as exc:
            logger.exception("Failed to contact GitHub OAuth token endpoint: %s", exc)
            return Response({"error": "Failed to exchange OAuth code."}, status=502)

        access_token = token_json.get("access_token")
        if not access_token:
            err_desc = token_json.get("error_description") or token_json.get("error", "OAuth failed")
            return Response({"error": f"GitHub OAuth rejected: {err_desc}"}, status=400)

        user_headers = {
            "Authorization": f"Bearer {access_token}",
            "Accept": "application/vnd.github+json",
        }
        try:
            user_resp = _safe_github_request(
                "GET", "https://api.github.com/user", headers=user_headers, timeout=15
            )
            gh_user = user_resp.json()
        except Exception as exc:
            logger.exception("Failed to fetch user profile from GitHub: %s", exc)
            return Response({"error": "Failed to fetch GitHub profile."}, status=502)

        github_id = str(gh_user.get("id"))
        username = gh_user.get("login") or f"gh_user_{github_id}"
        email = gh_user.get("email") or ""
        name = gh_user.get("name") or username
        avatar_url = gh_user.get("avatar_url") or ""

        profile = UserProfile.objects.filter(github_id=github_id).first()
        if profile:
            user = profile.user
            profile.avatar_url = avatar_url
            profile.github_username = username
            profile.github_token = access_token
            profile.save()
        else:
            user, _ = User.objects.get_or_create(
                username=username,
                defaults={"email": email, "first_name": name},
            )
            profile, _ = UserProfile.objects.get_or_create(
                user=user,
                defaults={
                    "github_id": github_id,
                    "github_username": username,
                    "avatar_url": avatar_url,
                    "github_token": access_token,
                },
            )

        org_membership = OrganizationMember.objects.filter(user=user).first()
        if not org_membership:
            org_name = f"{username}'s Team"
            slug = slugify(username) or "my-team"
            counter = 1
            base_slug = slug
            while Organization.objects.filter(slug=slug).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            org = Organization.objects.create(name=org_name, slug=slug)
            OrganizationMember.objects.create(
                organization=org, user=user, role=OrganizationMember.ROLE_OWNER
            )
        else:
            org = org_membership.organization

        token = ApiToken.generate_token(user)

        user_orgs = Organization.objects.filter(members__user=user)
        return Response(
            {
                "token": token.key,
                "user": UserSerializer(user).data,
                "organizations": OrganizationSerializer(
                    user_orgs, many=True, context={"user": user}
                ).data,
                "active_organization": OrganizationSerializer(
                    org, context={"user": user}
                ).data,
            }
        )


class DemoLoginView(APIView):
    """
    Allows 1-click test login for quick local testing and portfolio demo
    without requiring a GitHub OAuth App registration.
    """

    def post(self, request):
        requested_user = request.data.get("username", "developer").strip() or "developer"
        user, _ = User.objects.get_or_create(
            username=requested_user,
            defaults={
                "email": f"{requested_user}@example.com",
                "first_name": requested_user.capitalize(),
            },
        )
        profile, _ = UserProfile.objects.get_or_create(
            user=user,
            defaults={
                "github_username": requested_user,
                "avatar_url": f"https://api.dicebear.com/7.x/identicon/svg?seed={requested_user}",
            },
        )

        membership = OrganizationMember.objects.filter(user=user).first()
        if not membership:
            org_name = f"{requested_user.capitalize()}'s Workspace"
            slug = slugify(requested_user) or "workspace"
            counter = 1
            base_slug = slug
            while Organization.objects.filter(slug=slug).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            org = Organization.objects.create(name=org_name, slug=slug)
            OrganizationMember.objects.create(
                organization=org, user=user, role=OrganizationMember.ROLE_OWNER
            )
        else:
            org = membership.organization

        token = ApiToken.generate_token(user)
        user_orgs = Organization.objects.filter(members__user=user)

        return Response(
            {
                "token": token.key,
                "user": UserSerializer(user).data,
                "organizations": OrganizationSerializer(
                    user_orgs, many=True, context={"user": user}
                ).data,
                "active_organization": OrganizationSerializer(
                    org, context={"user": user}
                ).data,
            }
        )


class CurrentUserView(APIView):
    """
    Returns current authenticated user details and accessible organizations.
    """

    def get(self, request):
        user = request.user
        if not user or not user.is_authenticated:
            tenant = resolve_tenant(request)
            return Response(
                {
                    "authenticated": False,
                    "user": None,
                    "organizations": [OrganizationSerializer(tenant).data],
                    "active_organization": OrganizationSerializer(tenant).data,
                }
            )

        active_tenant = resolve_tenant(request)
        user_orgs = Organization.objects.filter(members__user=user)
        return Response(
            {
                "authenticated": True,
                "user": UserSerializer(user).data,
                "organizations": OrganizationSerializer(
                    user_orgs, many=True, context={"user": user}
                ).data,
                "active_organization": OrganizationSerializer(
                    active_tenant, context={"user": user}
                ).data,
            }
        )


class OrganizationListCreateView(APIView):
    """
    Lists user organizations or creates a new Organization (workspace/team).
    """

    def get(self, request):
        user = request.user
        if user and user.is_authenticated:
            orgs = Organization.objects.filter(members__user=user)
        else:
            orgs = Organization.objects.all()[:5]

        return Response(
            OrganizationSerializer(orgs, many=True, context={"user": user}).data
        )

    def post(self, request):
        name = request.data.get("name", "").strip()
        if not name:
            return Response({"error": "Organization name is required."}, status=400)

        user = request.user
        base_slug = slugify(name) or "team"
        slug = base_slug
        counter = 1
        while Organization.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{counter}"
            counter += 1

        org = Organization.objects.create(name=name, slug=slug)
        if user and user.is_authenticated:
            OrganizationMember.objects.create(
                organization=org, user=user, role=OrganizationMember.ROLE_OWNER
            )

        return Response(
            OrganizationSerializer(org, context={"user": user}).data, status=201
        )


class ReviewListCreateView(APIView):
    def get(self, request):
        tenant = resolve_tenant(request)
        reviews = (
            Review.objects.filter(organization=tenant)
            .annotate(issue_count=Count("issues"))
            .order_by("-created_at")
        )
        return Response(ReviewListSerializer(reviews, many=True).data)

    def post(self, request):
        code = request.data.get("code")
        language = request.data.get("language")

        if not isinstance(code, str) or not code.strip():
            return Response({"error": "Code must not be empty."}, status=400)
        if len(code) > MAX_CODE_LENGTH:
            return Response(
                {"error": "Code must be at most 15,000 characters."},
                status=400,
            )
        if not isinstance(language, str) or not language.strip():
            return Response({"error": "Language is required."}, status=400)
        if len(language.strip()) > 30:
            return Response(
                {"error": "Language must be at most 30 characters."},
                status=400,
            )

        language = language.strip()
        try:
            result = review_code(code, language)
        except Exception as exc:
            logger.exception("Gemini review failed")
            err_str = str(exc)
            if "API_KEY_INVALID" in err_str or "API key not valid" in err_str:
                return Response(
                    {
                        "error": "AI review failed: Your GEMINI_API_KEY is invalid. Please set a valid key in backend/.env."
                    },
                    status=502,
                )
            if "RESOURCE_EXHAUSTED" in err_str or "429" in err_str:
                return Response(
                    {
                        "error": "AI review failed: Gemini quota or rate limit exceeded. Please try again shortly."
                    },
                    status=502,
                )
            return Response(AI_ERROR, status=502)

        tenant = resolve_tenant(request)
        created_by = request.user if getattr(request.user, "is_authenticated", False) else None

        total_lines = len(code.split("\n"))
        review = Review.objects.create(
            organization=tenant,
            created_by=created_by,
            code=code,
            language=language,
            summary=result["summary"].strip(),
            source=Review.SOURCE_CODE,
        )
        for raw_issue in result["issues"]:
            cleaned = clean_issue(raw_issue, total_lines)
            if cleaned is None:
                continue
            Issue.objects.create(review=review, **cleaned)

        return Response(ReviewSerializer(review).data, status=201)


class PRReviewView(APIView):
    def post(self, request):
        pr_url = request.data.get("pr_url", "")
        if not isinstance(pr_url, str) or not pr_url.strip():
            return Response({"error": "pr_url is required."}, status=400)
        pr_url = pr_url.strip()

        user_token = get_effective_github_token(request.user)
        try:
            files = fetch_pr_files(pr_url, token=user_token)
        except ValueError as exc:
            return Response({"error": str(exc)}, status=400)
        except Exception:
            logger.exception("GitHub fetch failed")
            return Response(
                {"error": "Could not fetch the pull request. Is the repository public?"},
                status=502,
            )

        if not files:
            return Response(
                {
                    "error": (
                        "No reviewable files found in this pull request. "
                        "All files may be binary, generated, or too large."
                    )
                },
                status=400,
            )

        def review_file(f):
            result = review_code(f["patch"], f["filename"], is_diff=True)
            return f["filename"], result

        file_results: dict = {}
        last_error = ""
        for f in files:
            try:
                filename, result = review_file(f)
                file_results[filename] = result
                time.sleep(0.3)
            except Exception as exc:
                logger.exception("Gemini file review failed for %s", f.get("filename"))
                last_error = str(exc)

        if not file_results:
            if "API_KEY_INVALID" in last_error or "API key not valid" in last_error:
                return Response(
                    {
                        "error": "AI review failed: Your GEMINI_API_KEY is invalid. Please set a valid key in backend/.env."
                    },
                    status=502,
                )
            return Response(AI_ERROR, status=502)

        tenant = resolve_tenant(request)
        created_by = request.user if getattr(request.user, "is_authenticated", False) else None

        overall_summary = "\n".join(
            f"{fname}: {res['summary']}" for fname, res in file_results.items()
        )
        review = Review.objects.create(
            organization=tenant,
            created_by=created_by,
            code="",
            language="",
            summary=overall_summary,
            source=Review.SOURCE_PR,
            pr_url=pr_url,
        )

        patch_line_counts = {f["filename"]: len(f["patch"].splitlines()) for f in files}
        for filename, result in file_results.items():
            total_lines = patch_line_counts.get(filename, 500)
            for raw_issue in result.get("issues", []):
                cleaned = clean_issue(raw_issue, total_lines)
                if cleaned is None:
                    continue
                Issue.objects.create(review=review, file=filename, **cleaned)

        data = ReviewSerializer(review).data
        data["patches"] = {f["filename"]: f["patch"] for f in files}
        return Response(data, status=201)


class ReviewDetailView(APIView):
    def get(self, request, review_id):
        review = get_object_or_404(Review, pk=review_id)
        data = ReviewSerializer(review).data
        if review.source == Review.SOURCE_PR and review.pr_url:
            try:
                files = fetch_pr_files(review.pr_url)
                data["patches"] = {f["filename"]: f["patch"] for f in files}
            except Exception:
                pass
        return Response(data)


class IssueFeedbackView(APIView):
    def post(self, request, issue_id):
        issue = get_object_or_404(Issue, pk=issue_id)
        feedback = request.data.get("feedback")
        if feedback not in ("up", "down"):
            return Response(
                {"error": 'Feedback must be "up" or "down".'},
                status=400,
            )
        issue.feedback = feedback
        issue.save(update_fields=["feedback"])
        return Response(IssueSerializer(issue).data)


class GitHubWebhookView(APIView):
    """
    Receives GitHub webhook events for pull requests, reviews modified files with Gemini,
    and automatically posts a review comment directly onto the PR.
    """

    def _verify_signature(self, request) -> bool:
        secret = os.getenv("GITHUB_WEBHOOK_SECRET", "").strip()
        if not secret:
            return True

        sig_header = request.headers.get("X-Hub-Signature-256", "")
        if not sig_header.startswith("sha256="):
            logger.warning("Webhook: missing or malformed X-Hub-Signature-256 header")
            return False

        expected = hmac.new(
            key=secret.encode("utf-8"),
            msg=request.body,
            digestmod=hashlib.sha256,
        ).hexdigest()

        return hmac.compare_digest(sig_header[7:], expected)

    def post(self, request):
        event = request.headers.get("X-GitHub-Event", "")

        logger.info(
            "Webhook received | event=%s | content-type=%s | body-size=%d",
            event,
            request.content_type,
            len(request.body),
        )

        if not self._verify_signature(request):
            logger.warning("Webhook: signature mismatch — request rejected")
            return Response({"error": "Invalid signature"}, status=403)

        if event == "ping":
            logger.info("Webhook: ping received — sending pong")
            return Response({"status": "pong", "message": "Webhook active"}, status=200)

        if event != "pull_request":
            logger.info("Webhook: ignoring event '%s'", event)
            return Response(
                {"status": "ignored", "reason": f"Unhandled event '{event}'"}, status=200
            )

        data = request.data
        action = data.get("action")
        logger.info("Webhook: pull_request action='%s'", action)

        if action not in ("opened", "synchronize", "reopened"):
            return Response(
                {"status": "ignored", "reason": f"Action '{action}' does not require review"},
                status=200,
            )

        pr_data = data.get("pull_request", {})
        pr_url = pr_data.get("html_url")
        pr_number = pr_data.get("number")
        repo_data = data.get("repository", {})
        owner = repo_data.get("owner", {}).get("login")
        repo = repo_data.get("name")

        logger.info("Webhook: processing PR #%s — %s", pr_number, pr_url)

        if not pr_url or not pr_number or not owner or not repo:
            logger.error(
                "Webhook: malformed payload — pr_url=%s pr_number=%s owner=%s repo=%s",
                pr_url,
                pr_number,
                owner,
                repo,
            )
            return Response({"error": "Malformed pull request payload."}, status=400)

        matched_user = User.objects.filter(username__iexact=owner).first()
        matched_profile = None
        if not matched_user:
            matched_profile = UserProfile.objects.filter(github_username__iexact=owner).first()
            if matched_profile:
                matched_user = matched_profile.user
        else:
            matched_profile = getattr(matched_user, "profile", None)

        user_token = (
            matched_profile.github_token
            if matched_profile and matched_profile.github_token
            else None
        )

        try:
            files = fetch_pr_files(pr_url, token=user_token)
        except Exception as exc:
            logger.exception("Webhook: failed to fetch PR files: %s", exc)
            return Response({"error": f"Failed to fetch files: {str(exc)}"}, status=400)

        if not files:
            logger.info("Webhook: no reviewable files found in PR #%s", pr_number)
            return Response(
                {"status": "skipped", "reason": "No reviewable files found."}, status=200
            )

        logger.info("Webhook: reviewing %d file(s) with Gemini...", len(files))

        def review_file(f):
            result = review_code(f["patch"], f["filename"], is_diff=True)
            return f["filename"], result

        file_results: dict = {}
        for f in files:
            try:
                filename, result = review_file(f)
                file_results[filename] = result
                time.sleep(0.3)
            except Exception as exc:
                logger.exception("Webhook: Gemini review failed for %s: %s", f.get("filename"), exc)

        if not file_results:
            logger.error(
                "Webhook: Gemini review failed for ALL files in PR #%s", pr_number
            )
            return Response({"error": "AI review failed for all files."}, status=502)

        if matched_user:
            membership = OrganizationMember.objects.filter(user=matched_user).first()
            tenant = membership.organization if membership else resolve_tenant(request)
        else:
            tenant = resolve_tenant(request)

        overall_summary = "\n".join(
            f"{fname}: {res['summary']}" for fname, res in file_results.items()
        )
        review = Review.objects.create(
            organization=tenant,
            created_by=matched_user,
            code="",
            language="",
            summary=overall_summary,
            source=Review.SOURCE_PR,
            pr_url=pr_url,
        )

        all_cleaned_issues = []
        patch_line_counts = {f["filename"]: len(f["patch"].splitlines()) for f in files}
        for filename, result in file_results.items():
            total_lines = patch_line_counts.get(filename, 500)
            for raw_issue in result.get("issues", []):
                cleaned = clean_issue(raw_issue, total_lines)
                if cleaned is None:
                    continue
                issue_obj = Issue.objects.create(review=review, file=filename, **cleaned)
                cleaned["file"] = filename
                cleaned["id"] = issue_obj.id
                all_cleaned_issues.append(cleaned)

        logger.info(
            "Webhook: review #%d created with %d issues for tenant: %s",
            review.id,
            len(all_cleaned_issues),
            tenant.name if tenant else "None",
        )

        comment_md = format_review_markdown(overall_summary, all_cleaned_issues)
        comment_posted = False
        comment_error = ""
        try:
            post_pr_comment(owner, repo, pr_number, comment_md, token=user_token)
            comment_posted = True
            logger.info("Webhook: comment posted to PR #%s successfully", pr_number)
        except Exception as exc:
            logger.exception("Webhook: failed to post comment to PR #%s: %s", pr_number, exc)
            comment_error = str(exc)

        return Response(
            {
                "status": "success",
                "review_id": review.id,
                "issues_count": len(all_cleaned_issues),
                "comment_posted": comment_posted,
                "comment_error": comment_error if not comment_posted else None,
            },
            status=200,
        )


class DashboardStatsView(APIView):
    """
    Returns aggregated KPIs, health metrics, and category breakdown for the SaaS dashboard,
    filtered to the active organization / tenant.
    """

    def get(self, request):
        tenant = resolve_tenant(request)
        tenant_filter = {"organization": tenant} if tenant else {}
        issue_filter = {"review__organization": tenant} if tenant else {}

        total_reviews = Review.objects.filter(**tenant_filter).count()
        total_issues = Issue.objects.filter(**issue_filter).count()
        high_count = Issue.objects.filter(severity="high", **issue_filter).count()
        med_count = Issue.objects.filter(severity="medium", **issue_filter).count()
        low_count = Issue.objects.filter(severity="low", **issue_filter).count()
        pr_count = Review.objects.filter(source=Review.SOURCE_PR, **tenant_filter).count()
        code_count = Review.objects.filter(source=Review.SOURCE_CODE, **tenant_filter).count()

        category_counts = (
            Issue.objects.filter(**issue_filter)
            .values("category")
            .annotate(count=Count("id"))
            .order_by("-count")[:5]
        )

        penalty = (high_count * 10) + (med_count * 4) + (low_count * 1)
        health_score = max(35, min(99, 100 - penalty)) if total_reviews > 0 else 100

        recent_reviews = (
            Review.objects.filter(**tenant_filter)
            .annotate(issue_count=Count("issues"))
            .order_by("-created_at")[:6]
        )

        data = {
            "total_reviews": total_reviews,
            "total_issues": total_issues,
            "high_issues": high_count,
            "medium_issues": med_count,
            "low_issues": low_count,
            "pr_reviews": pr_count,
            "code_reviews": code_count,
            "health_score": health_score,
            "categories": list(category_counts),
            "recent_reviews": ReviewListSerializer(recent_reviews, many=True).data,
            "model_name": os.getenv("GEMINI_MODEL", "gemini-3.5-flash"),
            "github_token_configured": bool(os.getenv("GITHUB_TOKEN")),
            "active_organization": (
                OrganizationSerializer(tenant, context={"user": request.user}).data
                if tenant
                else None
            ),
        }
        return Response(data)


class IssueAIChatView(APIView):
    """
    Interactive Q&A assistant for explaining an issue, recommending fixes,
    or generating framework-specific unit tests with Gemini.
    """

    def post(self, request, issue_id):
        issue = get_object_or_404(Issue, pk=issue_id)
        question = request.data.get("question", "").strip()
        history = request.data.get("history", [])

        if not question:
            return Response({"error": "Question is required."}, status=400)

        issue_dict = {
            "file": issue.file,
            "line": issue.line,
            "severity": issue.severity,
            "category": issue.category,
            "problem": issue.problem,
            "why_it_matters": issue.why_it_matters,
            "suggested_fix": issue.suggested_fix,
        }

        try:
            answer = chat_about_issue(issue_dict, question, history)
            return Response({"response": answer})
        except Exception as exc:
            logger.exception("AI chat failed for issue #%s: %s", issue_id, exc)
            return Response({"error": f"AI Assistant error: {str(exc)}"}, status=502)


def get_effective_github_token(user):
    """
    Returns user's GitHub OAuth token if logged in with GitHub,
    or falls back to GITHUB_TOKEN from .env.
    """
    if user and user.is_authenticated:
        profile = getattr(user, "profile", None)
        if profile and profile.github_token:
            return profile.github_token
    return os.getenv("GITHUB_TOKEN", "").strip()


def get_current_webhook_url(request=None):
    """
    Returns the public webhook destination URL (preferring CURRENT_TUNNEL_URL from .env).
    """
    tunnel_url = os.getenv("CURRENT_TUNNEL_URL", "").strip().rstrip("/")
    if tunnel_url:
        return f"{tunnel_url}/api/webhooks/github/"
    if request:
        return request.build_absolute_uri("/api/webhooks/github/")
    return "http://localhost:8000/api/webhooks/github/"


class GitHubUserReposView(APIView):
    """
    Fetches the authenticated user's repositories from GitHub API
    and checks if our webhook is already active on each repo.
    """

    def get(self, request):
        token = get_effective_github_token(request.user)
        if not token:
            return Response(
                {
                    "error": "GitHub token not found. Please sign in with GitHub to view your repositories."
                },
                status=401,
            )

        headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }

        try:
            resp = _safe_github_request(
                "GET",
                "https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator",
                headers=headers,
                timeout=15,
            )
            if resp.status_code != 200:
                return Response(
                    {"error": f"GitHub API error: {resp.text}"},
                    status=resp.status_code,
                )
            repos_data = resp.json()
        except Exception as exc:
            logger.exception("Failed to fetch user repos from GitHub: %s", exc)
            return Response({"error": "Failed to connect to GitHub API."}, status=502)

        webhook_url = get_current_webhook_url(request)
        configured_repo = os.getenv("GITHUB_REPO", "").strip().lower()
        configured_hook_id = os.getenv("GITHUB_WEBHOOK_ID", "").strip()

        result = []
        for r in repos_data:
            full_name = r.get("full_name", "")
            is_env_repo = configured_repo and full_name.lower() == configured_repo

            result.append(
                {
                    "id": r.get("id"),
                    "name": r.get("name"),
                    "full_name": full_name,
                    "owner": r.get("owner", {}).get("login"),
                    "private": r.get("private", False),
                    "html_url": r.get("html_url"),
                    "default_branch": r.get("default_branch", "main"),
                    "description": r.get("description") or "",
                    "stars": r.get("stargazers_count", 0),
                    "forks": r.get("forks_count", 0),
                    "webhook_active": bool(is_env_repo),
                    "webhook_id": configured_hook_id if is_env_repo else None,
                    "updated_at": r.get("updated_at"),
                }
            )

        return Response(
            {
                "repositories": result,
                "webhook_url": webhook_url,
                "total_count": len(result),
            }
        )


class GitHubWebhookToggleView(APIView):
    """
    1-Click install or delete webhook on a GitHub repository.
    """

    def post(self, request):
        owner = request.data.get("owner", "").strip()
        repo = request.data.get("repo", "").strip()
        enable = bool(request.data.get("enable", True))
        hook_id = request.data.get("webhook_id")

        if not owner or not repo:
            return Response(
                {"error": "Both 'owner' and 'repo' are required."}, status=400
            )

        token = get_effective_github_token(request.user)
        if not token:
            return Response(
                {"error": "No GitHub authorization token available."}, status=401
            )

        headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }

        webhook_url = get_current_webhook_url(request)

        if not enable:
            if not hook_id:
                try:
                    hooks_resp = _safe_github_request(
                        "GET",
                        f"https://api.github.com/repos/{owner}/{repo}/hooks",
                        headers=headers,
                        timeout=12,
                    )
                    if hooks_resp.status_code == 200:
                        for h in hooks_resp.json():
                            u = h.get("config", {}).get("url", "")
                            if "/webhooks/github" in u:
                                hook_id = h.get("id")
                                break
                except Exception:
                    pass

            if hook_id:
                del_url = f"https://api.github.com/repos/{owner}/{repo}/hooks/{hook_id}"
                del_resp = _safe_github_request(
                    "DELETE", del_url, headers=headers, timeout=12
                )
                if del_resp.status_code in (204, 404):
                    return Response(
                        {"status": "disabled", "message": "Webhook removed successfully."}
                    )
                return Response(
                    {"error": f"Failed to delete webhook: {del_resp.text}"},
                    status=del_resp.status_code,
                )
            return Response(
                {"status": "disabled", "message": "Webhook already inactive."}
            )

        try:
            check_resp = _safe_github_request(
                "GET",
                f"https://api.github.com/repos/{owner}/{repo}/hooks",
                headers=headers,
                timeout=12,
            )
            if check_resp.status_code == 200:
                for h in check_resp.json():
                    u = h.get("config", {}).get("url", "")
                    if "/webhooks/github" in u:
                        patch_url = (
                            f"https://api.github.com/repos/{owner}/{repo}/hooks/{h['id']}"
                        )
                        _safe_github_request(
                            "PATCH",
                            patch_url,
                            headers=headers,
                            json={
                                "config": {
                                    "url": webhook_url,
                                    "content_type": "json",
                                    "insecure_ssl": "0",
                                },
                                "events": ["pull_request", "push"],
                                "active": True,
                            },
                            timeout=12,
                        )
                        return Response(
                            {
                                "status": "enabled",
                                "webhook_id": h["id"],
                                "webhook_url": webhook_url,
                                "message": "Existing webhook updated with current URL.",
                            }
                        )
        except Exception as e:
            logger.warning("Could not list hooks on %s/%s: %s", owner, repo, e)

        create_url = f"https://api.github.com/repos/{owner}/{repo}/hooks"
        payload = {
            "name": "web",
            "active": True,
            "events": ["pull_request", "push"],
            "config": {
                "url": webhook_url,
                "content_type": "json",
                "insecure_ssl": "0",
            },
        }

        try:
            create_resp = _safe_github_request(
                "POST", create_url, headers=headers, json=payload, timeout=15
            )
            if create_resp.status_code in (200, 201):
                hook_data = create_resp.json()
                return Response(
                    {
                        "status": "enabled",
                        "webhook_id": hook_data.get("id"),
                        "webhook_url": webhook_url,
                        "message": "Webhook successfully installed on GitHub!",
                    }
                )
            err_body = create_resp.text
            return Response(
                {"error": f"GitHub rejected webhook creation: {err_body}"},
                status=create_resp.status_code,
            )
        except Exception as exc:
            logger.exception("Failed to create webhook: %s", exc)
            return Response({"error": f"Failed to create webhook: {str(exc)}"}, status=502)


@ensure_csrf_cookie
def server_portal_view(request):
    """Server-rendered Django Template portal with CSRF-protected quick audit form."""
    error_message = ""
    created_review = None
    created_issues = []
    submitted_code = ""
    submitted_language = "python"

    if request.method == "POST":
        submitted_code = request.POST.get("code", "")
        submitted_language = request.POST.get("language", "python").strip() or "python"

        if not submitted_code.strip():
            error_message = "Code snippet cannot be empty."
        elif len(submitted_code) > MAX_CODE_LENGTH:
            error_message = "Code must be at most 15,000 characters."
        else:
            try:
                result = review_code(submitted_code, submitted_language)
                tenant = Organization.objects.first()
                if not tenant:
                    tenant = Organization.objects.create(
                        name="Personal Workspace", slug="personal-workspace"
                    )

                total_lines = len(submitted_code.splitlines()) or 1
                created_review = Review.objects.create(
                    organization=tenant,
                    code=submitted_code,
                    language=submitted_language[:30],
                    summary=result["summary"].strip(),
                    source=Review.SOURCE_CODE,
                )
                for raw_issue in result.get("issues", []):
                    cleaned = clean_issue(raw_issue, total_lines)
                    if cleaned is None:
                        continue
                    issue_obj = Issue.objects.create(review=created_review, **cleaned)
                    created_issues.append(issue_obj)
            except Exception as exc:
                logger.exception("Portal audit failed: %s", exc)
                error_message = f"AI review failed: {exc}"

    recent_reviews = (
        Review.objects.select_related("organization")
        .annotate(issue_count=Count("issues"))
        .order_by("-created_at")[:8]
    )

    context = {
        "total_reviews": Review.objects.count(),
        "total_issues": Issue.objects.count(),
        "org_count": Organization.objects.count(),
        "model_name": os.getenv("GEMINI_MODEL", "gemini-3.5-flash"),
        "recent_reviews": recent_reviews,
        "error_message": error_message,
        "created_review": created_review,
        "created_issues": created_issues,
        "submitted_code": submitted_code,
        "submitted_language": submitted_language,
    }
    return render(request, "reviews/portal.html", context)

