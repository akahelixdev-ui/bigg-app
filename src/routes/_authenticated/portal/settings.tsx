import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Loading, PageHeader } from "@/components/dash/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, useProfile, useUser } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/portal/settings")({
  component: PortalSettings,
});

function PortalSettings() {
  const qc = useQueryClient();
  const { data: user } = useUser();
  const { data: profile, isLoading } = useProfile();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    title: "",
    institution: "",
    department: "",
    country: "Bangladesh",
    phone: "",
    orcid: "",
    bio: "",
  });

  useEffect(() => {
    if (!profile) return;
    setForm({
      full_name: profile.full_name ?? "",
      title: profile.title ?? "",
      institution: profile.institution ?? "",
      department: profile.department ?? "",
      country: profile.country ?? "Bangladesh",
      phone: profile.phone ?? "",
      orcid: profile.orcid ?? "",
      bio: profile.bio ?? "",
    });
  }, [profile]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured() || !user) {
      toast.info("Preview mode — Neon database connection coming next");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: user.id, email: user.email ?? null, ...form });
    setBusy(false);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success("Profile updated");
    qc.invalidateQueries({ queryKey: ["profile"] });
  }

  if (isLoading) return <Loading />;

  return (
    <>
      <PageHeader
        title="Profile & Settings"
        description="Your researcher details used to prefill new proposals."
      />
      <form onSubmit={save} className="grid max-w-2xl gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="s-name">Full name</Label>
            <Input
              id="s-name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-title">Title / position</Label>
            <Input
              id="s-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="s-inst">Institution</Label>
            <Input
              id="s-inst"
              value={form.institution}
              onChange={(e) => setForm({ ...form, institution: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-dept">Department</Label>
            <Input
              id="s-dept"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <Label htmlFor="s-country">Country</Label>
            <Input
              id="s-country"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-phone">Phone</Label>
            <Input
              id="s-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-orcid">ORCID iD</Label>
            <Input
              id="s-orcid"
              placeholder="0000-0000-0000-0000"
              value={form.orcid}
              onChange={(e) => setForm({ ...form, orcid: e.target.value })}
            />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="s-bio">Research bio</Label>
          <Textarea
            id="s-bio"
            rows={4}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
        </div>
        <div>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </form>
    </>
  );
}
