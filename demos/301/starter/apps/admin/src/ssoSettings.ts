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

  // TODO(SSO-241): persist the requested value and change metadata.
  return {
    ...current,
    requireSso: current.requireSso,
  };
}

export function renderSsoSettingCopy(): string {
  // TODO(SSO-241): explain the workspace-wide impact before an admin enables it.
  return "Use single sign-on";
}
