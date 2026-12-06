import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Empty, Loading, PageHeader } from "@/components/dash/Shell";
import { DocumentList } from "@/components/dash/ProposalView";
import { deleteDocument, errMsg } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/portal/documents")({
  component: PortalDocuments,
});

function PortalDocuments() {
  const { data = [], isLoading, refetch } = useQuery({
    queryKey: ["my-documents"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .eq("owner_id", u.user?.id ?? "")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <>
      <PageHeader
        title="Documents & Reports"
        description="Files uploaded across your proposals and active projects."
      />
      {isLoading ? (
        <Loading />
      ) : data.length === 0 ? (
        <Empty title="No documents yet">
          Documents uploaded with proposals or shared by BIGG appear here.
        </Empty>
      ) : (
        <DocumentList
          docs={data}
          onDelete={async (d) => {
            try {
              await deleteDocument(d);
              refetch();
            } catch (e) {
              toast.error(errMsg(e));
            }
          }}
        />
      )}
    </>
  );
}
