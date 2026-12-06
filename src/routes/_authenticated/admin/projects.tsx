import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Empty, Loading, PageHeader } from "@/components/dash/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errMsg, fmtDate } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/admin/projects")({
  component: AdminProjects,
});

function AdminProjects() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [progress, setProgress] = useState("0");
  const [status, setStatus] = useState<"active" | "on_hold" | "completed">("active");
  const [updateNote, setUpdateNote] = useState("");

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-projects"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  async function save(id: string) {
    const pct = Math.min(100, Math.max(0, Number(progress) || 0));
    const { error } = await supabase
      .from("projects")
      .update({ progress: pct, status, latest_update: updateNote.trim() || null })
      .eq("id", id);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success("Project updated");
    setEditing(null);
    qc.invalidateQueries();
  }

  return (
    <>
      <PageHeader
        title="Projects"
        description="Track milestones, progress, and updates for approved studies."
      />
      {isLoading ? (
        <Loading />
      ) : data.length === 0 ? (
        <Empty title="No projects yet">
          Approved proposals automatically create research projects here.
        </Empty>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {data.map((p) => (
            <li key={p.id} className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.status} · {fmtDate(p.start_date)} – {fmtDate(p.end_date)} · {p.progress}%
                  </p>
                  {p.latest_update && <p className="mt-1 text-xs">{p.latest_update}</p>}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (editing === p.id) {
                      setEditing(null);
                      return;
                    }
                    setEditing(p.id);
                    setProgress(String(p.progress));
                    setStatus(p.status);
                    setUpdateNote(p.latest_update ?? "");
                  }}
                >
                  {editing === p.id ? "Cancel" : "Update"}
                </Button>
              </div>
              {editing === p.id && (
                <div className="mt-4 grid gap-3 rounded-md border border-border bg-secondary/30 p-3 sm:grid-cols-3">
                  <select
                    aria-label="Project status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "active" | "on_hold" | "completed")}
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="on_hold">On hold</option>
                    <option value="completed">Completed</option>
                  </select>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    placeholder="Progress %"
                  />
                  <Input
                    value={updateNote}
                    onChange={(e) => setUpdateNote(e.target.value)}
                    placeholder="Latest update"
                  />
                  <div className="sm:col-span-3">
                    <Button size="sm" onClick={() => void save(p.id)}>
                      Save changes
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
