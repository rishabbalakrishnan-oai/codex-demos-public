import type { WorkspaceSecuritySettings } from "../../../packages/contracts/src/sso.js";

export interface UpdateSsoRequirementCommand {
  requireSso: boolean;
  actorId: string;
}

export function updateSsoRequirement(
  current: WorkspaceSecuritySettings,
  command: UpdateSsoRequirementCommand,
): WorkspaceSecuritySettings {
  if (command.requireSso && !current.ssoProviderConfigured) {
    throw new Error("Configure an SSO provider before requiring SSO.");
  }
  if (command.requireSso === current.requireSso) return current;

  return {
    ...current,
    requireSso: command.requireSso,
    version: current.version + 1,
    updatedBy: command.actorId,
  };
}

export function renderSsoSettingCopy(): string {
  return [
    "Require SSO for all workspace members.",
    "Members using passwords will be asked to sign in again.",
  ].join(" ");
}
