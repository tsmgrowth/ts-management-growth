"use server";

import { revalidatePath } from "next/cache";
import { requireClient } from "@/lib/session";
import { uploadDocument, getDownloadUrl, deleteDocument, loadDocument, MAX_FILE_BYTES, ACCEPTED_LABEL } from "@/lib/documents";

export type DocActionState = { error: string; ok?: string; url?: string };

export async function uploadMyDocument(_p: DocActionState, fd: FormData): Promise<DocActionState> {
  const client = await requireClient();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };
  if (file.size > MAX_FILE_BYTES) return { error: "Files must be 15 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await uploadDocument(client.email, client.customerId, null, { name: file.name, bytes });
  if ("error" in result) return { error: result.error };
  revalidatePath("/portal");
  return { error: "", ok: `Uploaded. Accepted types: ${ACCEPTED_LABEL}.` };
}

/** Every call re-checks that the document actually belongs to the signed-in client — a client can never
 * reach another client's document just by knowing or guessing its id. */
export async function downloadMyDocument(documentId: string, _p: DocActionState, _fd: FormData): Promise<DocActionState> {
  const client = await requireClient();
  const doc = await loadDocument(documentId);
  if (!doc || doc.customer_id !== client.customerId) return { error: "Document not found." };
  const result = await getDownloadUrl(client.email, documentId);
  if ("error" in result) return { error: result.error };
  return { error: "", url: result.url };
}

export async function deleteMyDocument(documentId: string, _p: DocActionState, _fd: FormData): Promise<DocActionState> {
  const client = await requireClient();
  const doc = await loadDocument(documentId);
  if (!doc || doc.customer_id !== client.customerId) return { error: "Document not found." };
  const result = await deleteDocument(client.email, documentId);
  if ("error" in result) return { error: result.error };
  revalidatePath("/portal");
  return { error: "", ok: "Removed." };
}
