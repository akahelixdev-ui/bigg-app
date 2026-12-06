import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Bell, ClipboardList, FolderKanban, Home, Inbox, ShieldCheck, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Shell } from "@/components/dash/Shell";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin Console — BIGG" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const { data: unreadMsgs = 0 } = useQuery({
    queryKey: ["messages", "unread-staff"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return 0;
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("read_by_staff", false);
      return count ?? 0;
    },
    refetchInterval: 30_000,
  });

  return (
    <Shell
      area="Admin"
      notificationsTo="/admin/notifications"
      switchLink={{ to: "/portal", label: "Researcher portal" }}
      nav={[
        { to: "/admin", label: "Overview", icon: Home, exact: true },
        { to: "/admin/applications", label: "Applications", icon: ClipboardList },
        { to: "/admin/projects", label: "Projects", icon: FolderKanban },
        { to: "/admin/messages", label: "Messages", icon: Inbox, badge: unreadMsgs },
        { to: "/admin/users", label: "Users & Roles", icon: Users },
        { to: "/admin/audit", label: "Audit Log", icon: ShieldCheck },
        { to: "/admin/notifications", label: "Notifications", icon: Bell },
      ]}
    >
      <Outlet />
    </Shell>
  );
}
