import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Empty, Loading, PageHeader } from "@/components/dash/Shell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, fmtDate, useUser } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/portal/messages")({
  component: PortalMessages,
});

function PortalMessages() {
  const qc = useQueryClient();
  const { data: user } = useUser();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const { data = [], isLoading } = useQuery({
    queryKey: ["my-messages"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("researcher_id", u.user?.id ?? "")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    if (!isSupabaseConfigured() || !user) {
      toast.info("Preview mode — Neon database connection coming next");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("messages").insert({
      researcher_id: user.id,
      sender_id: user.id,
      body: body.trim(),
      read_by_researcher: true,
    });
    setBusy(false);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    setBody("");
    qc.invalidateQueries({ queryKey: ["my-messages"] });
  }

  return (
    <>
      <PageHeader
        title="Messages"
        description="Direct communication with the BIGG scientific team."
      />
      {isLoading ? (
        <Loading />
      ) : (
        <div className="rounded-lg border border-border p-4">
          {data.length === 0 ? (
            <Empty title="No messages yet">
              Send a message below to reach the BIGG coordination team.
            </Empty>
          ) : (
            <ul className="mb-4 space-y-3">
              {data.map((m) => (
                <li
                  key={m.id}
                  className={`rounded-md p-3 text-sm ${
                    m.sender_id === m.researcher_id ? "bg-primary/10" : "bg-secondary/60"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {fmtDate(m.created_at, true)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={send} className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            <Textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write a message to BIGG…"
            />
            <div>
              <Button type="submit" size="sm" disabled={busy || !body.trim()}>
                Send message
              </Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
