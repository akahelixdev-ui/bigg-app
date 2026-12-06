import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ProposalStatus = Database["public"]["Enums"]["proposal_status"];
export type AppRole = Database["public"]["Enums"]["app_role"];
export type Proposal = Database["public"]["Tables"]["proposals"]["Row"];
export type DocumentRow = Database["public"]["Tables"]["documents"]["Row"];

export const STATUS_LABEL: Record<ProposalStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  revision_requested: "Revision requested",
  approved: "Approved",
  rejected: "Not approved",
  withdrawn: "Withdrawn",
};

export const STATUS_TONE: Record<ProposalStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  submitted: "bg-accent text-accent-foreground",
  under_review: "bg-info/10 text-info",
  revision_requested: "bg-warning/15 text-warning-foreground",
  approved: "bg-success/12 text-success",
  rejected: "bg-destructive/10 text-destructive",
  withdrawn: "bg-muted text-muted-foreground",
};

export const CATEGORIES = [
  "Human genetics & genomics",
  "Cellular & molecular biology",
  "Molecular epidemiology",
  "Biobanking & sample science",
  "Bioinformatics",
  "Molecular diagnostics",
  "Other",
];

export const BUCKET = "research-documents";

export function useUser() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) {
        return { id: "preview-researcher", email: "researcher@bigg.org" };
      }
      const { data } = await supabase.auth.getUser();
      return data.user;
    },
    staleTime: 60_000,
  });
}

export function useRoles() {
  return useQuery({
    queryKey: ["my-roles"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [] as AppRole[];
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return [] as AppRole[];
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      if (error) throw error;
      return (data ?? []).map((r) => r.role);
    },
    staleTime: 60_000,
  });
}

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return null;
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data, error } = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return 0;
      const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
      return count ?? 0;
    },
    refetchInterval: 30_000,
  });
}

export function fmtDate(d: string | null | undefined, withTime = false) {
  if (!d) return "—";
  const date = new Date(d);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) });
}

export function fmtMoney(n: number | null | undefined, cur = "BDT") {
  if (n == null) return "—";
  return `${cur} ${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function fmtSize(b: number | null | undefined) {
  if (!b) return "—";
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export function errMsg(e: unknown) {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong";
}

export async function uploadDocument(opts: { file: File; ownerId: string; proposalId?: string | null; projectId?: string | null; kind: string }) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not signed in");
  if (opts.file.size > 25 * 1024 * 1024) throw new Error("Files must be 25 MB or smaller");
  const safe = opts.file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);
  const path = `${opts.ownerId}/${opts.proposalId ?? opts.projectId ?? "general"}/${crypto.randomUUID()}-${safe}`;
  const up = await supabase.storage.from(BUCKET).upload(path, opts.file, { contentType: opts.file.type || "application/octet-stream" });
  if (up.error) throw up.error;
  const { error } = await supabase.from("documents").insert({
    owner_id: opts.ownerId,
    uploaded_by: u.user.id,
    proposal_id: opts.proposalId ?? null,
    project_id: opts.projectId ?? null,
    kind: opts.kind,
    name: opts.file.name,
    storage_path: path,
    size_bytes: opts.file.size,
    mime_type: opts.file.type || null,
  });
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
}

export async function openDocument(path: string) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 120);
  if (error) throw error;
  window.open(data.signedUrl, "_blank", "noopener");
}

export async function deleteDocument(doc: { id: string; storage_path: string }) {
  const { error } = await supabase.from("documents").delete().eq("id", doc.id);
  if (error) throw error;
  await supabase.storage.from(BUCKET).remove([doc.storage_path]);
}
