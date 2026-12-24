"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { uploadDocument, getDownloadUrl, deleteDocument, loadDocument, MAX_FILE_BYTES, ACCEPTED_LABEL } from "@/lib/documents";

export type DocActionState = { error: string; ok?: string; url?: string };

export async function uploadCustomerDocument(customerId: string, _p: DocActionState, fd: FormData): Promise<DocActionState> {
  const actor = await requireAdmin();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };
  if (file.size > MAX_FILE_BYTES) return { error: "Files must be 15 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await uploadDocument(actor, customerId, null, { name: file.name, bytes });
  if ("error" in result) return { error: result.error };
  revalidatePath(`/admin/customers/${customerId}`);
  return { error: "", ok: `Uploaded. Accepted types: ${ACCEPTED_LABEL}.` };
}

export async function downloadCustomerDocument(documentId: string, _p: DocActionState, _fd: FormData): Promise<DocActionState> {
  const actor = await requireAdmin();
  const doc = await loadDocument(documentId);
  if (!doc) return { error: "Document not found." };
  const result = await getDownloadUrl(actor, documentId);
  if ("error" in result) return { error: result.error };
  return { error: "", url: result.url };
}

export async function deleteCustomerDocument(documentId: string, _p: DocActionState, _fd: FormData): Promise<DocActionState> {
  const actor = await requireAdmin();
  const doc = await loadDocument(documentId);
  if (!doc) return { error: "Document not found." };
  const result = await deleteDocument(actor, documentId);
  if ("error" in result) return { error: result.error };
  revalidatePath(`/admin/customers/${doc.customer_id}`);
  return { error: "", ok: "Removed." };
}
