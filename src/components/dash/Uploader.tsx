import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { uploadDocument, errMsg } from "@/lib/portal";

export function Uploader({ ownerId, proposalId, projectId, kinds, onDone }: {
  ownerId: string; proposalId?: string | null; projectId?: string | null; kinds: string[]; onDone: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState(kinds[0] ?? "Supporting document");
  const [busy, setBusy] = useState(false);

  async function handle(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) await uploadDocument({ file, ownerId, proposalId: proposalId ?? null, projectId: projectId ?? null, kind });
      toast.success(files.length > 1 ? `${files.length} files uploaded` : "File uploaded");
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div
      className="rounded-lg border border-dashed border-border p-5"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); void handle(e.dataTransfer.files); }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="doc-kind">Document type</label>
        <select id="doc-kind" value={kind} onChange={(e) => setKind(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
          {kinds.map((k) => <option key={k}>{k}</option>)}
        </select>
        <button type="button" disabled={busy} onClick={() => input.current?.click()}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-input px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50">
          <Upload className="h-4 w-4" />{busy ? "Uploading…" : "Choose files"}
        </button>
        <p className="text-xs text-muted-foreground">or drop files here · PDF, Word, Excel, images · max 25 MB each</p>
      </div>
      <input ref={input} type="file" multiple hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.zip" onChange={(e) => void handle(e.target.files)} />
    </div>
  );
}
