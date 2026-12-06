import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Empty, Loading, PageHeader } from "@/components/dash/Shell";
import { Button } from "@/components/ui/button";
import { errMsg, type AppRole } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/admin/users")({
  component: AdminUsers,
});

function AdminUsers() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return { profiles: [], roles: [] };
      const [p, r] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      if (p.error) throw p.error;
      return { profiles: p.data ?? [], roles: r.data ?? [] };
    },
  });

  async function toggleRole(userId: string, role: AppRole, grant: boolean) {
    const { error } = await supabase.rpc("set_user_role", {
      _user: userId,
      _role: role,
      _grant: grant,
    });
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success(`${role} ${grant ? "granted" : "revoked"}`);
    qc.invalidateQueries({ queryKey: ["admin-users"] });
  }

  return (
    <>
      <PageHeader
        title="Users & Roles"
        description="Manage researcher, reviewer, and administrator access."
      />
      {isLoading ? (
        <Loading />
      ) : !data || data.profiles.length === 0 ? (
        <Empty title="No user accounts yet">
          Registered researchers and staff will appear here once Neon Auth is connected.
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">User</th>
                <th className="px-4 py-2.5 font-medium">Institution</th>
                <th className="px-4 py-2.5 font-medium">Roles</th>
                <th className="px-4 py-2.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.profiles.map((u) => {
                const userRoles = data.roles
                  .filter((r) => r.user_id === u.id)
                  .map((r) => r.role);
                const isReviewer = userRoles.includes("reviewer");
                const isAdmin = userRoles.includes("admin");
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{u.full_name || "Unnamed"}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{u.institution ?? "—"}</td>
                    <td className="px-4 py-3 text-xs">{userRoles.join(", ") || "researcher"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void toggleRole(u.id, "reviewer", !isReviewer)}
                        >
                          {isReviewer ? "Revoke reviewer" : "Make reviewer"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void toggleRole(u.id, "admin", !isAdmin)}
                        >
                          {isAdmin ? "Revoke admin" : "Make admin"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
