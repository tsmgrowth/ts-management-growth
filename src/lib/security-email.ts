// Owner notification for a security event worth their attention (an account lockout, or a repeat-offender
// escalation). Deliberately plain and low-drama — this is a working notice, not a marketing email — but
// shares the same visual shell as every other TSM email.
import { C, FONT, SITE, button, esc, pill, shell } from "./email";

const typeLabel: Record<string, string> = {
  login_failed: "Failed sign-in",
  login_locked: "Account locked",
  pin_reset_failed: "Failed security PIN attempt",
  pin_reset_locked: "Password-reset PIN locked",
  ai_injection_blocked: "Blocked AI prompt-injection attempt",
  quick_unlock_biometric_failed: "Failed Face ID/Touch ID quick-unlock attempt",
  ssn_viewed: "Full SSN viewed",
  ssn_updated: "Full SSN added or changed",
  ssn_cleared: "Full SSN removed",
  document_uploaded: "Client document uploaded",
  document_upload_rejected: "Client document upload rejected",
  document_downloaded: "Client document downloaded",
  document_deleted: "Client document deleted",
  ai_assistant_used: "AI assistant used",
  new_device_trusted: "New device signed in",
};

export function securityAlertEmail(input: {
  type: string;
  severity: string;
  actorEmail?: string | null;
  actorTable?: string | null;
  detail?: Record<string, unknown>;
}) {
  const who = input.actorEmail || "unknown";
  const escalation = input.detail?.escalation as string | undefined;
  const escalationCount = input.detail?.count as number | undefined;

  const headline = escalation === "suspend"
    ? `${who} has had ${escalationCount} lockout-grade security events in the last 7 days — consider suspending this account.`
    : escalation === "review"
    ? `${who} has had ${escalationCount} lockout-grade security events in the last 7 days — worth a look.`
    : `${typeLabel[input.type] ?? input.type}: ${who}`;

  const hero = `${pill("SECURITY")}<div style="margin-top:16px;font:800 26px/1.3 ${FONT};color:#ffffff;letter-spacing:-0.02em;">${esc(headline)}</div>`;
  const body = `
    <div style="font:400 15px/1.6 ${FONT};color:${C.ink};">
      ${escalation ? "This is an automatic recommendation based on repeated security events — nothing has been changed automatically. " : ""}
      Account: <strong>${esc(who)}</strong>${input.actorTable ? ` (${esc(input.actorTable)})` : ""}.
    </div>
    <div style="margin-top:18px;">${button(`${SITE}/admin/security`, "View security log &rarr;")}</div>`;
  return {
    subject: escalation ? `Security: ${who} flagged ${escalationCount}x this week` : `Security: ${typeLabel[input.type] ?? input.type}`,
    text: `${headline} ${SITE}/admin/security`,
    html: shell({ preheader: headline, hero, body, footNote: "Automatic security notice." }),
  };
}
