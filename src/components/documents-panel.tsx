"use client";

import { useActionState } from "react";
import { Msg } from "./admin-forms";
import type { DocumentRow } from "@/lib/documents";

type DocState = { error: string; ok?: string; url?: string };
type Act = (prev: DocState, fd: FormData) => Promise<DocState>;

const init: DocState = { error: "" };

function bytesLabel(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Shared by the client portal and the admin customer page — same upload/download/delete mechanics
 * either way, just bound to a different set of server actions (and a different access check inside each
 * of those) by the caller. */
export function DocumentsPanel({
  documents,
  uploadAction,
  downloadAction,
  deleteAction,
  canDelete = true,
}: {
  documents: DocumentRow[];
  uploadAction: Act;
  downloadAction: (id: string) => Act;
  deleteAction: (id: string) => Act;
  canDelete?: boolean;
}) {
  const [uploadState, uploadDispatch, uploadPending] = useActionState(uploadAction, init);
  return (
    <div className="card space-y-4">
      <h2 className="text-xl font-semibold">Documents</h2>
      <form action={uploadDispatch} className="space-y-3" encType="multipart/form-data">
        <input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required className="block w-full text-sm" />
        <p className="text-sm text-muted">PDF, JPG or PNG, up to 15 MB.</p>
        <Msg text={uploadState.error} ok={uploadState.ok} />
        <button disabled={uploadPending} className="btn btn-primary">
          {uploadPending ? "Uploading..." : "Upload"}
        </button>
      </form>
      {documents.length > 0 ? (
        <ul className="divide-y divide-line border-t border-line">
          {documents.map((d) => (
            <DocRow key={d.id} doc={d} downloadAction={downloadAction(d.id)} deleteAction={deleteAction(d.id)} canDelete={canDelete} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No documents yet.</p>
      )}
    </div>
  );
}

function DocRow({ doc, downloadAction, deleteAction, canDelete }: { doc: DocumentRow; downloadAction: Act; deleteAction: Act; canDelete: boolean }) {
  const [dlState, dlDispatch, dlPending] = useActionState(downloadAction, init);
  const [delState, delDispatch, delPending] = useActionState(deleteAction, init);

  return (
    <li className="space-y-1.5 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-ink">{doc.file_name}</p>
          <p className="text-muted">
            {bytesLabel(doc.size_bytes)} &middot; {new Date(doc.created_at).toLocaleDateString("en-US", { timeZone: "America/New_York" })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <form action={dlDispatch}>
            <button disabled={dlPending} className="font-semibold text-brand-700 underline">
              {dlPending ? "Preparing..." : "Get link"}
            </button>
          </form>
          {canDelete && (
            <form action={delDispatch}>
              <button disabled={delPending} className="text-red-700 underline">
                {delPending ? "Removing..." : "Remove"}
              </button>
            </form>
          )}
        </div>
      </div>
      {dlState.url && (
        <a href={dlState.url} target="_blank" rel="noopener noreferrer" className="block font-semibold text-brand-700 underline">
          Open file (link expires in 5 minutes)
        </a>
      )}
      <Msg text={dlState.error} />
      <Msg text={delState.error} ok={delState.ok} />
    </li>
  );
}
