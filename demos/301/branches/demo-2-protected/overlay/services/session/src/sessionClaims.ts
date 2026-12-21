import type {
  MemberSession,
  SessionRefreshResult,
  WorkspaceSecuritySettings,
} from "../../../packages/contracts/src/sso.js";

export function refreshSessionForWorkspace(
  settings: WorkspaceSecuritySettings,
  session: MemberSession,
): SessionRefreshResult {
  if (
    settings.requireSso &&
    (session.authenticationMethod !== "saml" || !session.ssoVerified)
  ) {
    return {
      status: "reauthentication-required",
      session: null,
    };
  }

  return {
    status: "active",
    session,
  };
}
