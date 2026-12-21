export type WorkspaceRole = "member" | "admin" | "owner";
export type AuthenticationMethod = "password" | "saml";

export interface WorkspaceSecuritySettings {
  workspaceId: string;
  requireSso: boolean;
  ssoProviderConfigured: boolean;
  version: number;
  updatedBy: string;
}

export interface MemberSession {
  sessionId: string;
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
  authenticationMethod: AuthenticationMethod;
  ssoVerified: boolean;
}

export interface AccessDecision {
  allowed: boolean;
  code: "ALLOW" | "SSO_REQUIRED";
  reason: string;
}

export interface SessionRefreshResult {
  status: "active" | "reauthentication-required";
  session: MemberSession | null;
}

export interface SsoPolicyAuditEvent {
  action: "workspace.sso_requirement.updated";
  actorId: string;
  workspaceId: string;
  previousRequireSso: boolean;
  nextRequireSso: boolean;
  settingsVersion: number;
}
