"use client";

import { useActionState, useTransition } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  deletePoAttachmentAction,
  getPoAttachmentSignedUrl,
  uploadPoAttachmentAction,
} from "@/lib/actions/attachments";
import type { ActionResult } from "@/lib/actions/result";
import { formatDateTime } from "@/lib/format";
import type { PurchaseOrderAttachment } from "@/lib/types/database";

const initialState: ActionResult = {};

export function PoAttachmentsPanel({
  purchaseOrderId,
  attachments,
  canUpload,
}: {
  purchaseOrderId: string;
  attachments: PurchaseOrderAttachment[];
  canUpload: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    uploadPoAttachmentAction,
    initialState,
  );
  const [busy, startTransition] = useTransition();

  return (
    <div className="space-y-4 p-4">
      {attachments.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">
          No documents attached yet.
        </p>
      ) : (
        <ul className="divide-y divide-outline-variant rounded border border-outline-variant">
          {attachments.map((file) => (
            <li
              key={file.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-title-md text-foreground">
                  {file.file_name}
                </p>
                <p className="text-label-sm text-muted-foreground">
                  {formatDateTime(file.created_at)}
                  {file.size_bytes
                    ? ` · ${(file.size_bytes / 1024).toFixed(0)} KB`
                    : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    startTransition(async () => {
                      const result = await getPoAttachmentSignedUrl(file.id);
                      if (result.url) window.open(result.url, "_blank");
                      else if (result.error) window.alert(result.error);
                    });
                  }}
                >
                  Download
                </Button>
                {canUpload ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm("Delete this attachment?")) return;
                      startTransition(async () => {
                        const result = await deletePoAttachmentAction(file.id);
                        if (result.error) window.alert(result.error);
                      });
                    }}
                  >
                    Delete
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canUpload ? (
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="purchaseOrderId" value={purchaseOrderId} />
          <div className="space-y-1">
            <Label htmlFor="file">Upload document</Label>
            <Input
              id="file"
              name="file"
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx,.xls,.xlsx"
            />
          </div>
          <AuthFormMessage error={state.error} success={state.success} />
          <Button type="submit" disabled={pending}>
            {pending ? "Uploading…" : "Upload"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
