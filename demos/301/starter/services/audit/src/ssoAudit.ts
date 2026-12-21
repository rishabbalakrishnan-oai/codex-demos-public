import type {
  SsoPolicyAuditEvent,
  WorkspaceSecuritySettings,
} from "../../../packages/contracts/src/sso.js";

export function buildSsoPolicyChangedEvent(
  _previous: WorkspaceSecuritySettings,
  _next: WorkspaceSecuritySettings,
  _actorId: string,
): SsoPolicyAuditEvent | null {
  // TODO(SSO-241): emit evidence for a real policy transition.
  return null;
}
