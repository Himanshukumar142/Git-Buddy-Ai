from django.urls import path

from .views import (
    CurrentUserView,
    DashboardStatsView,
    DemoLoginView,
    GitHubAuthUrlView,
    GitHubOAuthCallbackView,
    GitHubUserReposView,
    GitHubWebhookToggleView,
    GitHubWebhookView,
    IssueAIChatView,
    IssueFeedbackView,
    OrganizationListCreateView,
    PRReviewView,
    ReviewDetailView,
    ReviewListCreateView,
)

urlpatterns = [
    # Auth & OAuth endpoints
    path("auth/github/url/", GitHubAuthUrlView.as_view()),
    path("auth/github/callback/", GitHubOAuthCallbackView.as_view()),
    path("auth/demo-login/", DemoLoginView.as_view()),
    path("auth/me/", CurrentUserView.as_view()),
    # Multi-tenancy / Organizations
    path("organizations/", OrganizationListCreateView.as_view()),
    # GitHub Repositories & 1-Click Webhooks
    path("repos/", GitHubUserReposView.as_view()),
    path("repos/webhook/toggle/", GitHubWebhookToggleView.as_view()),
    # Reviews & Dashboard
    path("stats/", DashboardStatsView.as_view()),
    path("reviews/", ReviewListCreateView.as_view()),
    path("reviews/from-pr/", PRReviewView.as_view()),
    path("reviews/<int:review_id>/", ReviewDetailView.as_view()),
    path("issues/<int:issue_id>/feedback/", IssueFeedbackView.as_view()),
    path("issues/<int:issue_id>/chat/", IssueAIChatView.as_view()),
    # GitHub Webhook Receivers
    path("webhooks/github/", GitHubWebhookView.as_view()),
    path("webhooks/github", GitHubWebhookView.as_view()),
]
