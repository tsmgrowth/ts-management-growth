// Client document storage — formation documents, EIN letters, and anything else a client sends us,
// stored in a private Supabase Storage bucket (never public) with every read going through a short-lived
// signed URL the server issues after checking the requester actually owns, or works for, the account the
// document belongs to.
//
// Nothing here is a substitute for a real malware-scanning service — that needs a third-party scanning
// API (e.g. an antivirus-as-a-service provider) this app doesn't have credentials for yet, and should be
// added as an extra layer in front of uploadDocument() below once that's decided. What this DOES do, and
// what's free: a strict file-type allowlist checked against the file's actual bytes (never just the
// browser-supplied Content-Type, which anyone can set to anything), a size cap, a storage filename that
// can't be used for path traversal or collisions, and a full audit/security-event trail of every upload,
// rejection, download and delete.
import { db } from "./db";
import { writeAudit } from "./audit";
import { logSecurityEvent } from "./security-events";

const BUCKET = "client-documents";
export const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
export const ACCEPTED_LABEL = "PDF, JPG or PNG";

// Magic-byte signatures for the only file types this app accepts.
const SIGNATURES: { mime: string; ext: string; magic: number[] }[] = [
  { mime: "application/pdf", ext: "pdf", magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { mime: "image/jpeg", ext: "jpg", magic: [0xff, 0xd8, 0xff] },
  { mime: "image/png", ext: "png", magic: [0x89, 0x50, 0x4e, 0x47] },
];

function sniff(bytes: Uint8Array): { mime: string; ext: string } | null {
  for (const sig of SIGNATURES) {
    if (bytes.length >= sig.magic.length && sig.magic.every((b, i) => bytes[i] === b)) return { mime: sig.mime, ext: sig.ext };
  }
  return null;
}

/** Keeps the original name for display only — it never touches the filesystem or storage path, so there
 * is nothing here for an attacker-controlled name to exploit (no path traversal, no null-byte tricks, no
 * collisions). The name actually used in storage is always a fresh random id plus a verified extension. */
function displayName(name: string): string {
  const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "_").trim().slice(0, 150);
  return cleaned || "document";
}

export type DocumentRow = {
  id: string;
  customer_id: string;
  invoice_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by: string;
  created_at: string;
};

export async function uploadDocument(
  actor: string,
  customerId: string,
  invoiceId: string | null,
  file: { name: string; bytes: Uint8Array }
): Promise<{ ok: true; id: string } | { error: string }> {
  if (file.bytes.length === 0) return { error: "That file is empty." };
  if (file.bytes.length > MAX_FILE_BYTES) {
    await logSecurityEvent({ type: "document_upload_rejected", severity: "warning", actorEmail: actor, detail: { reason: "too large", customerId, size: file.bytes.length } });
    return { error: "Files must be 15 MB or smaller." };
  }
  const sniffed = sniff(file.bytes);
  if (!sniffed) {
    await logSecurityEvent({ type: "document_upload_rejected", severity: "warning", actorEmail: actor, detail: { reason: "unsupported type", customerId, name: file.name } });
    return { error: `Only ${ACCEPTED_LABEL} files are accepted.` };
  }

  const storagePath = `${customerId}/${crypto.randomUUID()}.${sniffed.ext}`;
  const { error: upErr } = await db().storage.from(BUCKET).upload(storagePath, file.bytes, { contentType: sniffed.mime, upsert: false });
  if (upErr) return { error: "Could not upload this file. Try again." };

  const { data, error } = await db()
    .from("documents")
    .insert({
      customer_id: customerId,
      invoice_id: invoiceId,
      storage_path: storagePath,
      file_name: displayName(file.name),
      mime_type: sniffed.mime,
      size_bytes: file.bytes.length,
      uploaded_by: actor,
    })
    .select("id")
    .single();
  if (error || !data) {
    await db().storage.from(BUCKET).remove([storagePath]); // don't leave an orphaned file if the DB insert failed
    return { error: "Could not save this file." };
  }

  await writeAudit(actor, "document.uploaded", "customer", customerId, { documentId: data.id, fileName: displayName(file.name) });
  await logSecurityEvent({ type: "document_uploaded", severity: "info", actorEmail: actor, detail: { customerId, documentId: data.id } });
  return { ok: true, id: data.id };
}

export async function listDocuments(customerId: string): Promise<DocumentRow[]> {
  const { data } = await db().from("documents").select("*").eq("customer_id", customerId).order("created_at", { ascending: false });
  return (data as DocumentRow[] | null) ?? [];
}

/** For callers to check who a document belongs to BEFORE deciding whether to allow a download/delete —
 * see the ownership-check note on getDownloadUrl/deleteDocument below. */
export async function loadDocument(documentId: string): Promise<DocumentRow | null> {
  const { data } = await db().from("documents").select("*").eq("id", documentId).maybeSingle();
  return (data as DocumentRow | null) ?? null;
}

/** Issues a short-lived (5 minute) signed URL — this is the ONLY way a document's bytes are ever
 * reachable; the bucket itself is private with no public URL. Every issuance is logged. Callers must
 * check the requester is allowed to see this customer's documents BEFORE calling this — it does not
 * re-check that itself, since "who's allowed" differs by caller (the owning client vs. staff). */
export async function getDownloadUrl(actor: string, documentId: string): Promise<{ url: string; fileName: string; customerId: string } | { error: string }> {
  const { data } = await db().from("documents").select("*").eq("id", documentId).maybeSingle();
  const doc = data as DocumentRow | null;
  if (!doc) return { error: "Document not found." };
  const { data: signed, error } = await db().storage.from(BUCKET).createSignedUrl(doc.storage_path, 300, { download: doc.file_name });
  if (error || !signed) return { error: "Could not open this file." };
  await logSecurityEvent({ type: "document_downloaded", severity: "info", actorEmail: actor, detail: { customerId: doc.customer_id, documentId } });
  return { url: signed.signedUrl, fileName: doc.file_name, customerId: doc.customer_id };
}

/** Same "caller must already have checked access" contract as getDownloadUrl. */
export async function deleteDocument(actor: string, documentId: string): Promise<{ ok: true; customerId: string } | { error: string }> {
  const { data } = await db().from("documents").select("*").eq("id", documentId).maybeSingle();
  const doc = data as DocumentRow | null;
  if (!doc) return { error: "Document not found." };
  await db().storage.from(BUCKET).remove([doc.storage_path]);
  await db().from("documents").delete().eq("id", documentId);
  await writeAudit(actor, "document.deleted", "customer", doc.customer_id, { documentId, fileName: doc.file_name });
  await logSecurityEvent({ type: "document_deleted", severity: "info", actorEmail: actor, detail: { customerId: doc.customer_id, documentId } });
  return { ok: true, customerId: doc.customer_id };
}
