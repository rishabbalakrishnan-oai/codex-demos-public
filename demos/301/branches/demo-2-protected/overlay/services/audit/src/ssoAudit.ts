import type {
  SsoPolicyAuditEvent,
  WorkspaceSecuritySettings,
} from "../../../packages/contracts/src/sso.js";

export function buildSsoPolicyChangedEvent(
  previous: WorkspaceSecuritySettings,
  next: WorkspaceSecuritySettings,
  actorId: string,
): SsoPolicyAuditEvent | null {
  if (previous.requireSso === next.requireSso) return null;

  return {
    action: "workspace.sso_requirement.updated",
    actorId,
    workspaceId: next.workspaceId,
    previousRequireSso: previous.requireSso,
    nextRequireSso: next.requireSso,
    settingsVersion: next.version,
  };
}
