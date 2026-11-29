from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Issue, Organization, OrganizationMember, Review, UserProfile


class OrganizationSerializer(serializers.ModelSerializer):
    member_count = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()

    class Meta:
        model = Organization
        fields = ["id", "name", "slug", "created_at", "member_count", "role"]

    def get_member_count(self, obj):
        return obj.members.count()

    def get_role(self, obj):
        user = self.context.get("user")
        if not user or not user.is_authenticated:
            return "member"
        membership = obj.members.filter(user=user).first()
        return membership.role if membership else "member"


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ["github_id", "github_username", "avatar_url", "created_at"]


class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "profile"]


class IssueSerializer(serializers.ModelSerializer):
    class Meta:
        model = Issue
        fields = [
            "id",
            "file",
            "line",
            "severity",
            "category",
            "problem",
            "why_it_matters",
            "suggested_fix",
            "confidence",
            "feedback",
        ]


class ReviewSerializer(serializers.ModelSerializer):
    issues = IssueSerializer(many=True, read_only=True)
    organization_name = serializers.CharField(
        source="organization.name", read_only=True, default=""
    )

    class Meta:
        model = Review
        fields = [
            "id",
            "organization",
            "organization_name",
            "code",
            "language",
            "summary",
            "source",
            "pr_url",
            "created_at",
            "issues",
        ]


class ReviewListSerializer(serializers.ModelSerializer):
    issue_count = serializers.IntegerField(read_only=True)
    organization_name = serializers.CharField(
        source="organization.name", read_only=True, default=""
    )

    class Meta:
        model = Review
        fields = [
            "id",
            "organization",
            "organization_name",
            "language",
            "summary",
            "source",
            "pr_url",
            "created_at",
            "issue_count",
        ]
