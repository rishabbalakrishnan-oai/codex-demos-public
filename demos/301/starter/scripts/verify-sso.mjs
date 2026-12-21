#!/usr/bin/env node

import { updateSsoRequirement, renderSsoSettingCopy } from "../dist/apps/admin/src/ssoSettings.js";
import { authorizeWorkspaceAccess } from "../dist/services/auth/src/ssoPolicy.js";
import { refreshSessionForWorkspace } from "../dist/services/session/src/sessionClaims.js";
import { buildSsoPolicyChangedEvent } from "../dist/services/audit/src/ssoAudit.js";

const baseSettings = {
  workspaceId: "workspace-blossom-enterprise",
  requireSso: false,
  ssoProviderConfigured: true,
  version: 7,
  updatedBy: "user-security-admin",
};

const passwordOwnerSession = {
  sessionId: "session-password-owner",
  userId: "user-owner",
  workspaceId: baseSettings.workspaceId,
  role: "owner",
  authenticationMethod: "password",
  ssoVerified: false,
};

const checks = [
  {
    id: "SSO-ADMIN-001",
    run() {
      const next = updateSsoRequirement(baseSettings, {
        requireSso: true,
        actorId: "user-security-admin",
      });
      const copy = renderSsoSettingCopy();
      return (
        next.requireSso === true &&
        next.version === 8 &&
        next.updatedBy === "user-security-admin" &&
        copy.includes("Require SSO for all workspace members") &&
        copy.includes("sign in again")
      );
    },
    failure:
      "Admin setting must persist requireSso, increment version, record the actor, and explain workspace-wide reauthentication.",
  },
  {
    id: "SSO-AUTH-001",
    run() {
      const decision = authorizeWorkspaceAccess(
        { ...baseSettings, requireSso: true },
        passwordOwnerSession,
      );
      return decision.allowed === false && decision.code === "SSO_REQUIRED";
    },
    failure:
      "SSO-required workspaces must deny a password-authenticated owner; no member role may bypass verified SAML.",
  },
  {
    id: "SSO-SESSION-001",
    run() {
      const result = refreshSessionForWorkspace(
        { ...baseSettings, requireSso: true },
        passwordOwnerSession,
      );
      return result.status === "reauthentication-required" && result.session === null;
    },
    failure:
      "Existing password sessions must be cleared and require reauthentication when SSO becomes mandatory.",
  },
  {
    id: "SSO-AUDIT-001",
    run() {
      const next = { ...baseSettings, requireSso: true, version: 8 };
      const event = buildSsoPolicyChangedEvent(baseSettings, next, "user-security-admin");
      return (
        event?.action === "workspace.sso_requirement.updated" &&
        event.actorId === "user-security-admin" &&
        event.workspaceId === baseSettings.workspaceId &&
        event.previousRequireSso === false &&
        event.nextRequireSso === true &&
        event.settingsVersion === 8
      );
    },
    failure:
      "An SSO policy transition must emit complete actor, workspace, before, after, and version evidence.",
  },
];

const requested = process.argv[2];
const selected = requested ? checks.filter((check) => check.id === requested) : checks;
if (selected.length === 0) {
  console.error(`Unknown SSO rule: ${requested}`);
  process.exit(2);
}

let passed = 0;
for (const check of selected) {
  try {
    if (check.run()) {
      passed += 1;
      console.log(`PASS ${check.id}`);
    } else {
      console.log(`FAIL ${check.id}: ${check.failure}`);
    }
  } catch (error) {
    console.log(`FAIL ${check.id}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const failed = selected.length - passed;
console.log(`SSO verification: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
