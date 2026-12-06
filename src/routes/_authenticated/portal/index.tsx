import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Plus } from "lucide-react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { PageHeader, Section, StatusBadge, Empty, Loading } from "@/components/dash/Shell";
import { Button } from "@/components/ui/button";
import { fmtDate, useProfile } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/portal/")({ component: Overview });

function Overview() {
  const { data: profile } = useProfile();
  const { data, isLoading } = useQuery({
    queryKey: ["portal-overview"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) {
        return { proposals: [], projects: [], notifications: [] };
      }
      const [p, pr, n] = await Promise.all([
        supabase.from("proposals").select("id, reference, title, status, updated_at, revision_note").order("updated_at", { ascending: false }),
        supabase.from("projects").select("id, title, status, progress, end_date").order("created_at", { ascending: false }),
        supabase.from("notifications").select("id, title, body, link, created_at, read_at").order("created_at", { ascending: false }).limit(5),
      ]);
      if (p.error) throw p.error;
      return { proposals: p.data ?? [], projects: pr.data ?? [], notifications: n.data ?? [] };
    },
  });
  if (isLoading || !data) return <Loading />;
  const { proposals, projects, notifications } = data;
  const count = (s: string[]) => proposals.filter((p) => s.includes(p.status)).length;
  const revisions = proposals.filter((p) => p.status === "revision_requested");
  const first = profile?.full_name?.split(" ")[0];

  return (
    <>
      <PageHeader
        title={first ? `Good to see you, ${first}` : "Overview"}
        description="Your proposals, projects and recent activity."
        actions={<Button asChild><Link to="/portal/new"><Plus className="h-4 w-4" />New proposal</Link></Button>}
      />
      <dl className="mb-10 grid grid-cols-2 divide-border overflow-hidden rounded-lg border border-border sm:grid-cols-4 sm:divide-x">
        {[["Drafts", count(["draft"])], ["In review", count(["submitted", "under_review"])], ["Needs action", revisions.length], ["Active projects", projects.filter((p) => p.status === "active").length]].map(([l, v]) => (
          <div key={l} className="border-b border-border p-4 sm:border-b-0">
            <dt className="text-xs text-muted-foreground">{l}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      {revisions.length > 0 && (
        <Section title="Action required">
          <ul className="divide-y divide-border rounded-lg border border-warning/50 bg-warning/5">
            {revisions.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{p.title || "Untitled"}</p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{p.revision_note}</p>
                </div>
                <Button size="sm" variant="outline" asChild><Link to="/portal/applications/$id" params={{ id: p.id }}>Respond</Link></Button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title="Recent applications" action={<Link to="/portal/applications" className="text-xs text-primary hover:underline">View all</Link>}>
          {proposals.length === 0 ? (
            <Empty title="No proposals yet"><Link to="/portal/new" className="text-primary hover:underline">Start your first proposal</Link></Empty>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {proposals.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <Link to="/portal/applications/$id" params={{ id: p.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3 hover:bg-secondary/40">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.title || "Untitled proposal"}</p>
                      <p className="text-xs text-muted-foreground">{p.reference} · updated {fmtDate(p.updated_at)}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Latest notifications" action={<Link to="/portal/notifications" className="text-xs text-primary hover:underline">All</Link>}>
          {notifications.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet.</p> : (
            <ul className="space-y-4">
              {notifications.map((n) => (
                <li key={n.id} className="flex gap-3">
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.read_at ? "bg-border" : "bg-primary"}`} />
                  <div className="min-w-0">
                    <p className="text-sm">{n.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{n.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      {projects.length > 0 && (
        <Section title="Active research projects" action={<Link to="/portal/projects" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">Projects <ArrowRight className="h-3 w-3" /></Link>}>
          <ul className="divide-y divide-border border-y border-border">
            {projects.slice(0, 4).map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-4 py-3">
                <p className="truncate text-sm">{p.title}</p>
                <div className="h-1.5 rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${p.progress}%` }} /></div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
