import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Empty, Loading, PageHeader, Section, StatusBadge } from "@/components/dash/Shell";
import { DocumentList, ProposalDetails } from "@/components/dash/ProposalView";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, fmtDate, useRoles, type ProposalStatus } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/admin/applications/$id")({
  component: AdminApplicationDetail,
});

function AdminApplicationDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data: roles = [] } = useRoles();
  const [note, setNote] = useState("");
  const [reviewerId, setReviewerId] = useState("");
  const [busy, setBusy] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-proposal", id],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return { p: null, docs: [], assignments: [], reviewers: [] };
      const [p, d, a, r] = await Promise.all([
        supabase.from("proposals").select("*").eq("id", id).maybeSingle(),
        supabase.from("documents").select("*").eq("proposal_id", id).order("created_at"),
        supabase.from("reviewer_assignments").select("*").eq("proposal_id", id).order("created_at"),
        supabase.from("user_roles").select("user_id").eq("role", "reviewer"),
      ]);
      if (p.error) throw p.error;
      const reviewerIds = (r.data ?? []).map((x) => x.user_id);
      const profilesRes =
        reviewerIds.length > 0
          ? await supabase.from("profiles").select("id, full_name, email").in("id", reviewerIds)
          : { data: [] };
      return {
        p: p.data,
        docs: d.data ?? [],
        assignments: a.data ?? [],
        reviewers: profilesRes.data ?? [],
      };
    },
  });

  if (isLoading) return <Loading />;
  const p = data?.p;
  if (!p) {
    return (
      <Empty title="Proposal not found">
        <Link to="/admin/applications" className="text-primary hover:underline">
          Back to all applications
        </Link>
      </Empty>
    );
  }

  const isAdmin = roles.includes("admin");
  const canTransition = p.status === "submitted" || p.status === "under_review";

  async function transition(to: ProposalStatus) {
    setBusy(true);
    const { error } = await supabase.rpc("admin_transition", {
      _id: id,
      _to: to,
      ...(note.trim() ? { _note: note.trim() } : {}),
    });
    setBusy(false);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success(`Proposal moved to ${to.replace("_", " ")}`);
    setNote("");
    qc.invalidateQueries();
  }

  async function assign() {
    if (!reviewerId) return;
    setBusy(true);
    const { error } = await supabase.rpc("assign_reviewer", { _proposal: id, _reviewer: reviewerId });
    setBusy(false);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success("Reviewer assigned");
    setReviewerId("");
    qc.invalidateQueries();
  }

  async function unassign(assignmentId: string) {
    const { error } = await supabase.rpc("unassign_reviewer", { _assignment: assignmentId });
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success("Reviewer removed");
    qc.invalidateQueries();
  }

  return (
    <>
      <PageHeader
        title={p.title || "Untitled proposal"}
        description={`${p.reference} · submitted ${fmtDate(p.submitted_at)}`}
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/applications">All applications</Link>
          </Button>
        }
      />

      <div className="mb-8 flex items-center gap-3">
        <StatusBadge status={p.status} />
        {p.decided_at && (
          <span className="text-xs text-muted-foreground">Decided {fmtDate(p.decided_at)}</span>
        )}
      </div>

      {isAdmin && canTransition && (
        <Section title="Decision & status">
          <div className="grid gap-4 rounded-lg border border-border p-4">
            <div className="grid gap-1.5">
              <Label htmlFor="admin-note">Decision or revision note</Label>
              <Textarea
                id="admin-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Required when requesting revisions or declining a proposal"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {p.status === "submitted" && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => void transition("under_review")}
                >
                  Mark under review
                </Button>
              )}
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void transition("revision_requested")}
              >
                Request revision
              </Button>
              <Button disabled={busy} onClick={() => void transition("approved")}>
                Approve &amp; create project
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => void transition("rejected")}
              >
                Decline
              </Button>
            </div>
          </div>
        </Section>
      )}

      {isAdmin && (
        <Section title="Scientific reviewers">
          <div className="grid gap-4 rounded-lg border border-border p-4">
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Select reviewer"
                value={reviewerId}
                onChange={(e) => setReviewerId(e.target.value)}
                className="h-9 min-w-60 rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="">Assign a reviewer…</option>
                {data.reviewers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.full_name || r.email || r.id}
                  </option>
                ))}
              </select>
              <Button size="sm" disabled={!reviewerId || busy} onClick={() => void assign()}>
                Assign
              </Button>
            </div>
            {data.assignments.length > 0 && (
              <ul className="divide-y divide-border border-t border-border">
                {data.assignments.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <div>
                      <p className="font-medium">
                        {data.reviewers.find((r) => r.id === a.reviewer_id)?.full_name ?? a.reviewer_id}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {a.status}
                        {a.recommendation ? ` · recommended: ${a.recommendation}` : ""}
                      </p>
                      {a.comments && <p className="mt-1 text-xs">{a.comments}</p>}
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => void unassign(a.id)}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Section>
      )}

      <Section title="Documents">
        <DocumentList docs={data.docs} />
      </Section>
      <ProposalDetails p={p} />
    </>
  );
}
