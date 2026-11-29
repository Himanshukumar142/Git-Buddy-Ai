import secrets
from django.contrib.auth.models import User
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Organization(models.Model):
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=100, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

    class Meta:
        ordering = ["created_at"]


class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    github_id = models.CharField(max_length=50, blank=True, default="")
    github_username = models.CharField(max_length=100, blank=True, default="")
    avatar_url = models.URLField(max_length=500, blank=True, default="")
    github_token = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} ({self.github_username or 'Local'})"


class OrganizationMember(models.Model):
    ROLE_OWNER = "owner"
    ROLE_ADMIN = "admin"
    ROLE_MEMBER = "member"

    ROLE_CHOICES = [
        (ROLE_OWNER, "Owner"),
        (ROLE_ADMIN, "Admin"),
        (ROLE_MEMBER, "Member"),
    ]

    organization = models.ForeignKey(
        Organization, on_delete=models.CASCADE, related_name="members"
    )
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="org_memberships"
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_MEMBER)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("organization", "user")

    def __str__(self):
        return f"{self.user.username} in {self.organization.name} ({self.role})"


class ApiToken(models.Model):
    key = models.CharField(max_length=64, primary_key=True)
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="auth_tokens"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def generate_token(cls, user):
        token_key = secrets.token_hex(32)
        return cls.objects.create(key=token_key, user=user)

    def __str__(self):
        return f"Token for {self.user.username}"


class Review(models.Model):
    SOURCE_CODE = "code"
    SOURCE_PR = "pr"

    organization = models.ForeignKey(
        Organization,
        related_name="reviews",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
    )
    created_by = models.ForeignKey(
        User,
        related_name="reviews",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    code = models.TextField(blank=True)
    language = models.CharField(max_length=30, blank=True)
    summary = models.TextField(blank=True)
    source = models.CharField(max_length=4, default=SOURCE_CODE)
    pr_url = models.URLField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Issue(models.Model):
    review = models.ForeignKey(
        Review,
        related_name="issues",
        on_delete=models.CASCADE,
    )
    file = models.CharField(max_length=255, blank=True, default="")
    line = models.IntegerField(null=True, blank=True)
    severity = models.CharField(max_length=10)
    category = models.CharField(max_length=50)
    problem = models.TextField()
    why_it_matters = models.TextField()
    suggested_fix = models.TextField()
    confidence = models.IntegerField(
        validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    feedback = models.CharField(max_length=4, blank=True, default="")
