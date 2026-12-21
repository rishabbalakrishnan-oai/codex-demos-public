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

  // TODO(SSO-241): enforce verified SAML for every role.
  return {
    allowed: true,
    code: "ALLOW",
    reason: `${session.role} sessions retain workspace access.`,
  };
}
