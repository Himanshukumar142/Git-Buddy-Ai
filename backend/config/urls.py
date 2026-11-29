from django.urls import include, path
from reviews.views import GitHubWebhookView

urlpatterns = [
    path("api/", include("reviews.urls")),
    path("webhooks/github/", GitHubWebhookView.as_view()),
    path("webhooks/github", GitHubWebhookView.as_view()),
]
