import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { PageHeader, StatusBadge, Section, Loading } from "@/components/dash/Shell";
import { ProposalDetails, DocumentList } from "@/components/dash/ProposalView";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/portal/applications/$id")({ component: Detail });

function Detail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["proposal", id],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return { p: null, docs: [] };
      const [p, d] = await Promise.all([
        supabase.from("proposals").select("*").eq("id", id).maybeSingle(),
        supabase.from("documents").select("*").eq("proposal_id", id).order("created_at"),
      ]);
      if (p.error) throw p.error;
      return { p: p.data, docs: d.data ?? [] };
    },
  });
  if (isLoading) return <Loading />;
  const p = data?.p;
  if (!p) return <p className="text-sm text-muted-foreground">Proposal not found.</p>;
  const editable = p.status === "draft" || p.status === "revision_requested";
  const canWithdraw = ["submitted", "under_review", "revision_requested"].includes(p.status);

  async function withdraw() {
    if (!confirm("Withdraw this proposal? This cannot be undone.")) return;
    const { error } = await supabase.rpc("withdraw_proposal", { _id: id });
    if (error) { toast.error(error.message); return; }
    toast.success("Proposal withdrawn");
    qc.invalidateQueries();
  }

  return (
    <>
      <PageHeader
        title={p.title || "Untitled proposal"}
        description={`${p.reference} · submitted ${fmtDate(p.submitted_at)}`}
        actions={<>
          {editable && <Button asChild><Link to="/portal/new" search={{ id: p.id }}>{p.status === "draft" ? "Continue editing" : "Revise & resubmit"}</Link></Button>}
          {canWithdraw && <Button variant="outline" onClick={() => void withdraw()}>Withdraw</Button>}
        </>}
      />
      <div className="mb-8 flex items-center gap-3"><StatusBadge status={p.status} />{p.decided_at && <span className="text-xs text-muted-foreground">Decided {fmtDate(p.decided_at)}</span>}</div>
      {p.status === "revision_requested" && p.revision_note && (
        <div className="mb-8 rounded-md border border-warning/50 bg-warning/5 p-4 text-sm"><p className="font-medium">Revision requested</p><p className="mt-1 whitespace-pre-wrap text-muted-foreground">{p.revision_note}</p></div>
      )}
      {p.decision_note && (
        <div className="mb-8 rounded-md border border-border p-4 text-sm"><p className="font-medium">Decision note</p><p className="mt-1 whitespace-pre-wrap text-muted-foreground">{p.decision_note}</p></div>
      )}
      <Section title="Documents"><DocumentList docs={data.docs} /></Section>
      <ProposalDetails p={p} />
    </>
  );
}
