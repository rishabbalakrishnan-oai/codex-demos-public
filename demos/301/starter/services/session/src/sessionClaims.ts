import type {
  MemberSession,
  SessionRefreshResult,
  WorkspaceSecuritySettings,
} from "../../../packages/contracts/src/sso.js";

export function refreshSessionForWorkspace(
  _settings: WorkspaceSecuritySettings,
  session: MemberSession,
): SessionRefreshResult {
  // TODO(SSO-241): require reauthentication for password sessions when SSO is required.
  return {
    status: "active",
    session,
  };
}
