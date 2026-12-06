import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { PageHeader, Empty, Loading } from "@/components/dash/Shell";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/portal/notifications")({ component: Notifications });

function Notifications() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["notifications", "list"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });
  async function markAll() {
    if (!isSupabaseConfigured()) return;
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }
  return (
    <>
      <PageHeader title="Notifications" actions={<Button variant="outline" onClick={() => void markAll()}>Mark all as read</Button>} />
      {isLoading ? <Loading /> : data.length === 0 ? <Empty title="No notifications" /> : (
        <ul className="divide-y divide-border border-y border-border">
          {data.map((n) => (
            <li key={n.id} className="flex gap-3 py-3">
              <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.read_at ? "bg-border" : "bg-primary"}`} />
              <div className="min-w-0 flex-1"><p className="text-sm">{n.title}</p><p className="text-xs text-muted-foreground">{n.body}</p></div>
              <span className="shrink-0 text-xs text-muted-foreground">{fmtDate(n.created_at, true)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
