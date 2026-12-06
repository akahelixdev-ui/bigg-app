import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Empty, Loading, PageHeader, StatusBadge } from "@/components/dash/Shell";
import { fmtDate, STATUS_LABEL, type ProposalStatus } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/admin/applications/")({
  component: AdminApplications,
});

function AdminApplications() {
  const [filter, setFilter] = useState<ProposalStatus | "all">("all");
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-proposals"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase
        .from("proposals")
        .select("id, reference, title, category, status, submitted_at, updated_at, applicant")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const rows = filter === "all" ? data : data.filter((p) => p.status === filter);
  const statuses = Array.from(new Set(data.map((p) => p.status)));

  return (
    <>
      <PageHeader
        title="All Applications"
        description="Review submitted proposals, assign reviewers, and record decisions."
      />
      {data.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status">
          {(["all", ...statuses] as const).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={filter === s}
              onClick={() => setFilter(s)}
              className={`rounded-full border px-3 py-1 text-xs ${
                filter === s
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "all" ? `All (${data.length})` : STATUS_LABEL[s]}
            </button>
          ))}
        </div>
      )}
      {isLoading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty title="No proposals found">
          Submitted proposals from researchers will appear here.
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Proposal</th>
                <th className="px-4 py-2.5 font-medium">Applicant</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Submitted</th>
                <th className="px-4 py-2.5 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((p) => {
                const applicantName =
                  p.applicant && typeof p.applicant === "object" && !Array.isArray(p.applicant)
                    ? String((p.applicant as Record<string, unknown>)["fullName"] ?? "—")
                    : "—";
                return (
                  <tr key={p.id} className="hover:bg-secondary/30">
                    <td className="px-4 py-3">
                      <Link
                        to="/admin/applications/$id"
                        params={{ id: p.id }}
                        className="font-medium hover:text-primary"
                      >
                        {p.title || "Untitled proposal"}
                      </Link>
                      <p className="text-xs text-muted-foreground">{p.reference}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{applicantName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{p.category ?? "—"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{fmtDate(p.submitted_at)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{fmtDate(p.updated_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
