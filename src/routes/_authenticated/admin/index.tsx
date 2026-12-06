import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Empty, Loading, PageHeader, Section, StatusBadge } from "@/components/dash/Shell";
import { Button } from "@/components/ui/button";
import { errMsg, fmtDate, useRoles } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/admin/")({ component: AdminOverview });

function AdminOverview() {
  const qc = useQueryClient();
  const configured = isSupabaseConfigured();
  const { data: roles = [] } = useRoles();
  const isAdmin = !configured || roles.includes("admin");

  const { data: adminExists = true } = useQuery({
    queryKey: ["admin-exists"],
    enabled: configured,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_exists");
      if (error) return true;
      return Boolean(data);
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      if (!configured) {
        return { proposals: [], projects: [], logs: [] };
      }
      const [p, pr, l] = await Promise.all([
        supabase
          .from("proposals")
          .select("id, reference, title, status, updated_at, category")
          .order("updated_at", { ascending: false }),
        supabase.from("projects").select("id, title, status, progress"),
        supabase
          .from("audit_logs")
          .select("id, action, entity, created_at")
          .order("created_at", { ascending: false })
          .limit(6),
      ]);
      if (p.error) throw p.error;
      return { proposals: p.data ?? [], projects: pr.data ?? [], logs: l.data ?? [] };
    },
  });

  async function claimFirstAdmin() {
    const { error } = await supabase.rpc("claim_first_admin");
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success("Administrator access claimed");
    qc.invalidateQueries();
  }

  if (isLoading || !data) return <Loading />;
  const { proposals, projects, logs } = data;
  const count = (statuses: string[]) => proposals.filter((p) => statuses.includes(p.status)).length;
  const pending = proposals.filter((p) => ["submitted", "under_review"].includes(p.status));

  return (
    <>
      <PageHeader
        title="Admin Console"
        description="Review research proposals, manage active studies, and oversee governance."
        actions={
          !adminExists ? (
            <Button onClick={() => void claimFirstAdmin()}>Claim first admin</Button>
          ) : undefined
        }
      />

      {!configured && (
        <div className="mb-8 rounded-md border border-border bg-secondary/50 p-4 text-xs text-muted-foreground">
          Preview mode — connect Neon Postgres &amp; Neon Auth to manage live proposals, reviewer
          assignments, and role permissions.
        </div>
      )}

      {configured && !isAdmin && roles.includes("reviewer") && (
        <div className="mb-8 rounded-md border border-border bg-secondary/50 p-4 text-xs text-muted-foreground">
          Signed in as scientific reviewer. You can view and submit recommendations on assigned
          proposals.
        </div>
      )}

      <dl className="mb-10 grid grid-cols-2 divide-border overflow-hidden rounded-lg border border-border sm:grid-cols-4 sm:divide-x">
        {[
          ["Submitted", count(["submitted"])],
          ["Under review", count(["under_review"])],
          ["Approved", count(["approved"])],
          ["Active projects", projects.filter((p) => p.status === "active").length],
        ].map(([label, val]) => (
          <div key={label} className="border-b border-border p-4 sm:border-b-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{val}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section
          title="Proposals awaiting review"
          action={
            <Link to="/admin/applications" className="text-xs text-primary hover:underline">
              All applications
            </Link>
          }
        >
          {pending.length === 0 ? (
            <Empty title="No proposals awaiting review">
              Submitted proposals will appear here for triage and reviewer assignment.
            </Empty>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {pending.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <Link
                    to="/admin/applications/$id"
                    params={{ id: p.id }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3 hover:bg-secondary/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.title || "Untitled proposal"}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.reference} · {p.category ?? "Uncategorised"} · {fmtDate(p.updated_at)}
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          title="Recent audit activity"
          action={
            <Link to="/admin/audit" className="text-xs text-primary hover:underline">
              Full log
            </Link>
          }
        >
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {logs.map((l) => (
                <li key={l.id} className="border-b border-border pb-2.5 text-xs last:border-b-0">
                  <p className="font-medium text-foreground">
                    {l.action} <span className="font-normal text-muted-foreground">on {l.entity}</span>
                  </p>
                  <p className="text-muted-foreground">{fmtDate(l.created_at, true)}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
