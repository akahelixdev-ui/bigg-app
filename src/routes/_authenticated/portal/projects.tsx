import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { PageHeader, Empty, Loading } from "@/components/dash/Shell";
import { fmtDate } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/portal/projects")({ component: Projects });

function Projects() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["my-projects"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <>
      <PageHeader title="Active Research Projects" description="Projects created from your approved proposals." />
      {isLoading ? <Loading /> : data.length === 0 ? <Empty title="No projects yet">Approved proposals appear here.</Empty> : (
        <ul className="divide-y divide-border border-y border-border">
          {data.map((p) => (
            <li key={p.id} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-center">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{p.title}</p><p className="text-xs text-muted-foreground">{p.status} · {fmtDate(p.start_date)} – {fmtDate(p.end_date)}</p>{p.latest_update && <p className="mt-1 text-xs">{p.latest_update}</p>}</div>
              <div><div className="h-1.5 rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${p.progress}%` }} /></div><p className="mt-1 text-right text-xs text-muted-foreground">{p.progress}%</p></div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
