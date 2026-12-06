import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FileText, FolderKanban, Files, Home, Inbox, Bell, Settings, FilePlus2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Shell } from "@/components/dash/Shell";
import { useRoles } from "@/lib/portal";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/portal")({
  head: () => ({ meta: [{ title: "Researcher Portal — BIGG" }, { name: "robots", content: "noindex" }] }),
  component: PortalLayout,
});

function PortalLayout() {
  const { data: roles = [] } = useRoles();
  const { data: unreadMsgs = 0 } = useQuery({
    queryKey: ["messages", "unread-researcher"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return 0;
      const { data: u } = await supabase.auth.getUser();
      const { count } = await supabase.from("messages").select("id", { count: "exact", head: true })
        .eq("researcher_id", u.user?.id ?? "").eq("read_by_researcher", false).neq("sender_id", u.user?.id ?? "");
      return count ?? 0;
    },
    refetchInterval: 30_000,
  });
  const staff = !isSupabaseConfigured() || roles.includes("admin") || roles.includes("reviewer");
  return (
    <Shell
      area="Researcher"
      notificationsTo="/portal/notifications"
      switchLink={staff ? { to: "/admin", label: "Open admin console" } : undefined}
      nav={[
        { to: "/portal", label: "Overview", icon: Home, exact: true },
        { to: "/portal/applications", label: "My Applications", icon: FileText },
        { to: "/portal/new", label: "New Research Proposal", icon: FilePlus2 },
        { to: "/portal/projects", label: "Active Projects", icon: FolderKanban },
        { to: "/portal/documents", label: "Documents & Reports", icon: Files },
        { to: "/portal/messages", label: "Messages", icon: Inbox, badge: unreadMsgs },
        { to: "/portal/notifications", label: "Notifications", icon: Bell },
        { to: "/portal/settings", label: "Profile & Settings", icon: Settings },
      ]}
    >
      <Outlet />
    </Shell>
  );
}
