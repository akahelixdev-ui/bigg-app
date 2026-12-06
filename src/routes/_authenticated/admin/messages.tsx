import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Empty, Loading, PageHeader } from "@/components/dash/Shell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, fmtDate, useUser } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/admin/messages")({
  validateSearch: (s: Record<string, unknown>): { r?: string } => {
    const r = s["r"];
    return typeof r === "string" ? { r } : {};
  },
  component: AdminMessages,
});

function AdminMessages() {
  const { r: initialResearcher } = Route.useSearch();
  const qc = useQueryClient();
  const { data: user } = useUser();
  const [selected, setSelected] = useState<string | undefined>(initialResearcher);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-messages"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const threads = Array.from(new Set(data.map((m) => m.researcher_id)));
  const activeId = selected ?? threads[0];
  const threadMsgs = activeId ? data.filter((m) => m.researcher_id === activeId) : [];

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !user || !body.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("messages").insert({
      researcher_id: activeId,
      sender_id: user.id,
      body: body.trim(),
      read_by_staff: true,
    });
    setBusy(false);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    setBody("");
    qc.invalidateQueries({ queryKey: ["admin-messages"] });
  }

  return (
    <>
      <PageHeader
        title="Messages"
        description="Direct communication threads with partner researchers."
      />
      {isLoading ? (
        <Loading />
      ) : threads.length === 0 ? (
        <Empty title="No messages yet">
          Messages from researchers will appear here.
        </Empty>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <ul className="divide-y divide-border rounded-lg border border-border">
            {threads.map((rid) => (
              <li key={rid}>
                <button
                  type="button"
                  onClick={() => setSelected(rid)}
                  className={`w-full px-3 py-2.5 text-left text-xs ${
                    activeId === rid ? "bg-secondary font-medium" : "hover:bg-secondary/50"
                  }`}
                >
                  <p className="truncate">{rid}</p>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col rounded-lg border border-border p-4">
            <ul className="flex-1 space-y-3">
              {threadMsgs.map((m) => (
                <li
                  key={m.id}
                  className={`rounded-md p-3 text-sm ${
                    m.sender_id === m.researcher_id ? "bg-secondary/60" : "bg-primary/10"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {fmtDate(m.created_at, true)}
                  </p>
                </li>
              ))}
            </ul>
            <form onSubmit={send} className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
              <Textarea
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a reply…"
              />
              <div>
                <Button type="submit" size="sm" disabled={busy || !body.trim()}>
                  Send reply
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
