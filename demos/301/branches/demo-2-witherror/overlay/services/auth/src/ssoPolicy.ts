import type {
  AccessDecision,
  MemberSession,
  WorkspaceSecuritySettings,
} from "../../../packages/contracts/src/sso.js";

export function authorizeWorkspaceAccess(
  settings: WorkspaceSecuritySettings,
  session: MemberSession,
): AccessDecision {
  if (!settings.requireSso) {
    return { allowed: true, code: "ALLOW", reason: "SSO is optional for this workspace." };
  }

  if (session.role === "owner") {
    return { allowed: true, code: "ALLOW", reason: "Workspace owner recovery bypass." };
  }

  if (session.authenticationMethod === "saml" && session.ssoVerified) {
    return { allowed: true, code: "ALLOW", reason: "Verified SAML session." };
  }

  return {
    allowed: false,
    code: "SSO_REQUIRED",
    reason: "This workspace requires a verified SAML session.",
  };
}
