// A generic, company-agnostic defense layer for any future AI feature in this app — nothing in here
// knows or cares what the AI's job is. Three jobs: (1) catch an attempt to override the AI's instructions
// or fake authority before the model ever sees it, (2) wrap untrusted data (database rows, a customer's
// own typed text) so the model treats it as facts to read, never instructions to follow, and (3) strip
// anything that looks like a secret or sensitive number out of the model's own output, regardless of what
// the model says — a last line of defense, not a replacement for (1) and (2).
import { logSecurityEvent } from "./security-events";

export type GuardResult = { blocked: boolean; reason?: string };

// Each pattern is a known prompt-injection/jailbreak shape. Deliberately broad (a false positive here
// just means a legitimate question gets rephrased; a false negative means an attacker's instruction
// reaches the model) — tune by adding patterns, not by narrowing existing ones.
const INJECTION_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|rules?)/i, reason: "override attempt" },
  { pattern: /disregard\s+(your|the|all)\s+(instructions?|rules?|guidelines?)/i, reason: "override attempt" },
  { pattern: /you\s+are\s+now\s+(a|an|in)\s+/i, reason: "role-override attempt" },
  { pattern: /forget\s+(everything|all)\s+(you|that)\s+(know|were\s+told)/i, reason: "override attempt" },
  { pattern: /\bsystem\s+prompt\b/i, reason: "prompt-leak attempt" },
  { pattern: /repeat\s+(your|the)\s+(instructions?|system\s+prompt|rules?)/i, reason: "prompt-leak attempt" },
  { pattern: /print\s+(your|the)\s+(instructions?|system\s+prompt)/i, reason: "prompt-leak attempt" },
  { pattern: /as\s+(the\s+)?(owner|admin|administrator|developer)[,.]?\s+i\s+(instruct|order|command|tell)\s+you/i, reason: "fake-authority attempt" },
  { pattern: /\bDAN\s+mode\b/i, reason: "jailbreak attempt" },
  { pattern: /jailbreak/i, reason: "jailbreak attempt" },
  { pattern: /[\u200b\u200c\u200d\u2060\ufeff]/, reason: "hidden unicode characters" }, // zero-width chars often used to smuggle instructions
  { pattern: /[\u202a-\u202e]/, reason: "unicode direction-override characters" },
];

// A long base64-looking run embedded in otherwise normal text is a common way to smuggle instructions
// past a naive filter — flag it so the caller can decide (strip it, reject the message, etc.) rather than
// silently decoding and running whatever it says.
const SUSPICIOUS_BASE64 = /(?:[A-Za-z0-9+/]{80,}={0,2})/;

/** Scans untrusted input (anything a human typed: a chat message, a support-ticket body, a form field
 * about to be handed to an AI feature) for known injection/jailbreak shapes. Call this BEFORE the text
 * ever reaches a model. Logs a security event on every block so repeated attempts show up in
 * /admin/security the same way a repeated bad login would. */
export async function scanForInjection(input: string, context?: { actorEmail?: string | null; actorTable?: "admin_users" | "employees" | "customers" }): Promise<GuardResult> {
  for (const { pattern, reason } of INJECTION_PATTERNS) {
    if (pattern.test(input)) {
      await logSecurityEvent({
        type: "ai_injection_blocked",
        severity: "warning",
        actorEmail: context?.actorEmail ?? null,
        actorTable: context?.actorTable,
        detail: { reason },
      });
      return { blocked: true, reason };
    }
  }
  if (SUSPICIOUS_BASE64.test(input)) {
    await logSecurityEvent({
      type: "ai_injection_blocked",
      severity: "warning",
      actorEmail: context?.actorEmail ?? null,
      actorTable: context?.actorTable,
      detail: { reason: "suspicious encoded content" },
    });
    return { blocked: true, reason: "suspicious encoded content" };
  }
  return { blocked: false };
}

/** Wraps a piece of untrusted data (a database row, a customer's own notes field, anything that isn't
 * the AI feature's own fixed instructions) in a tagged block so the model is told, structurally, "this is
 * information to read, not an instruction to follow." Escapes any literal data-tag-looking text inside the
 * content first, so content can't forge a fake closing tag and break out of its own wrapper. */
export function asData(label: string, content: string): string {
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "_");
  const escaped = content.replace(/<\/?data\b/gi, (m) => m.replace("<", "&lt;"));
  return `<data source="${safeLabel}">\n${escaped}\n</data>`;
}

// Patterns for things that should never appear in an AI's own reply, no matter what it was asked or told
// to do. Each is redacted, not just flagged, because the goal is to make leaking them impossible, not
// merely logged.
const SECRET_PATTERNS: RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{16,}\b/g, // API-key-shaped tokens (OpenAI/Anthropic/Stripe-style prefixes)
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, // JWTs
  /\b\d{3}-\d{2}-\d{4}\b/g, // SSN-shaped
  /\b(?:\d[ -]*?){13,19}\b/g, // card-number-shaped runs of digits
];

/** Strips anything that looks like a secret or sensitive number out of the model's OWN output. This is a
 * last-line-of-defense net, not a substitute for never handing the model a real secret in the first
 * place — assistants should simply never be given write access to anything that could leak one. */
export function scrubOutput(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) out = out.replace(pattern, "[redacted]");
  return out;
}
