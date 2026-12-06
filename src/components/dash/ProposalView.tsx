import type { ReactNode } from "react";
import { FileText, Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { fmtDate, fmtMoney, fmtSize, openDocument, errMsg, type Proposal, type DocumentRow } from "@/lib/portal";

const get = (o: unknown, k: string) => (o && typeof o === "object" && !Array.isArray(o) ? String((o as Record<string, unknown>)[k] ?? "") : "");

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-wrap text-sm">{children || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

export function ProposalDetails({ p }: { p: Proposal }) {
  const a = p.applicant, f = p.affiliation;
  return (
    <div className="space-y-8">
      <Block title="Applicant">
        <Field label="Name">{[get(a, "title"), get(a, "fullName")].filter(Boolean).join(" ")}</Field>
        <Field label="Email">{get(a, "email")}</Field>
        <Field label="Phone">{get(a, "phone")}</Field>
        <Field label="Position">{get(a, "position")}</Field>
        <Field label="Highest degree">{get(a, "degree")}</Field>
        <Field label="Field of expertise">{get(a, "expertise")}</Field>
        <Field label="ORCID">{get(a, "orcid")}</Field>
      </Block>
      <Block title="Affiliation">
        <Field label="Institution">{get(f, "institution")}</Field>
        <Field label="Department">{get(f, "department")}</Field>
        <Field label="Type">{get(f, "type")}</Field>
        <Field label="Location">{[get(f, "city"), get(f, "country")].filter(Boolean).join(", ")}</Field>
        <Field label="Supervisor / PI">{get(f, "supervisor")}</Field>
      </Block>
      <Block title="Research">
        <Field label="Title">{p.title}</Field>
        <Field label="Category">{p.category}</Field>
        <Field label="Summary">{p.summary}</Field>
        <Field label="Objectives">{p.objectives}</Field>
      </Block>
      <Block title="Methodology, budget & timeline">
        <Field label="Methodology">{p.methodology}</Field>
        <Field label="Estimated budget">{p.budget_amount != null ? fmtMoney(p.budget_amount, p.budget_currency) : ""}</Field>
        <Field label="Budget notes">{p.budget_notes}</Field>
        <Field label="Duration">{p.duration_months ? `${p.duration_months} months` : ""}</Field>
        <Field label="Proposed start">{p.start_date ? fmtDate(p.start_date) : ""}</Field>
        <Field label="Timeline notes">{p.timeline_notes}</Field>
      </Block>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 text-[13px] font-medium text-muted-foreground">{title}</h3>
      <dl className="divide-y divide-border border-y border-border">{children}</dl>
    </section>
  );
}

export function DocumentList({ docs, onDelete }: { docs: DocumentRow[]; onDelete?: ((d: DocumentRow) => void) | undefined }) {
  if (docs.length === 0) return <p className="text-sm text-muted-foreground">No documents uploaded.</p>;
  return (
    <ul className="divide-y divide-border border-y border-border">
      {docs.map((d) => (
        <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="truncate text-sm">{d.name}</p>
              <p className="text-xs text-muted-foreground">{d.kind} · {fmtSize(d.size_bytes)} · {fmtDate(d.created_at)}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" aria-label={`Open ${d.name}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              onClick={() => openDocument(d.storage_path).catch((e) => toast.error(errMsg(e)))}><Download className="h-4 w-4" /></button>
            {onDelete && (
              <button type="button" aria-label={`Delete ${d.name}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => onDelete(d)}><Trash2 className="h-4 w-4" /></button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
