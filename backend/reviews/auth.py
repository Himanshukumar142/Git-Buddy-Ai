from django.utils.text import slugify
from rest_framework import authentication, exceptions

from .models import ApiToken, Organization, OrganizationMember


class TokenAuth(authentication.BaseAuthentication):
    """
    Authenticates requests via 'Authorization: Bearer <TOKEN>'
    """

    def authenticate(self, request):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header:
            return None

        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() not in ("bearer", "token"):
            return None

        token_key = parts[1]
        try:
            token = ApiToken.objects.select_related("user").get(key=token_key)
        except ApiToken.DoesNotExist:
            raise exceptions.AuthenticationFailed("Invalid or expired session token.")

        return (token.user, token)


def resolve_tenant(request):
    """
    Resolves the active Organization for the given request.
    Priority:
      1. 'X-Organization-Id' HTTP header
      2. User's active/first organization membership
      3. Fallback to default 'Personal Workspace' (for unauthenticated or initial dev state)
    """
    user = getattr(request, "user", None)
    org_id_header = request.headers.get("X-Organization-Id") or request.query_params.get("org_id")

    if user and user.is_authenticated:
        # If user explicitly requested an org
        if org_id_header:
            try:
                membership = OrganizationMember.objects.select_related("organization").get(
                    user=user, organization_id=org_id_header
                )
                return membership.organization
            except OrganizationMember.DoesNotExist:
                pass  # Fall through to default user org

        # User's primary org membership
        first_membership = (
            OrganizationMember.objects.filter(user=user)
            .select_related("organization")
            .first()
        )
        if first_membership:
            return first_membership.organization

        # If user has no org yet, create one for them
        org_name = f"{user.username}'s Team"
        base_slug = slugify(user.username) or "team"
        slug = base_slug
        counter = 1
        while Organization.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{counter}"
            counter += 1

        org = Organization.objects.create(name=org_name, slug=slug)
        OrganizationMember.objects.create(
            organization=org, user=user, role=OrganizationMember.ROLE_OWNER
        )
        return org

    # Anonymous / fallback
    if org_id_header:
        org = Organization.objects.filter(id=org_id_header).first()
        if org:
            return org

    default_org = Organization.objects.first()
    if not default_org:
        default_org = Organization.objects.create(
            name="Personal Workspace", slug="personal-workspace"
        )
    return default_org
