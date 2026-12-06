export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          id?: never
        }
        Relationships: []
      }
      documents: {
        Row: {
          created_at: string
          id: string
          kind: string
          mime_type: string | null
          name: string
          owner_id: string
          project_id: string | null
          proposal_id: string | null
          size_bytes: number | null
          storage_path: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          mime_type?: string | null
          name: string
          owner_id: string
          project_id?: string | null
          proposal_id?: string | null
          size_bytes?: number | null
          storage_path: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          mime_type?: string | null
          name?: string
          owner_id?: string
          project_id?: string | null
          proposal_id?: string | null
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_project_fk"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          proposal_id: string | null
          read_by_researcher: boolean
          read_by_staff: boolean
          researcher_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          proposal_id?: string | null
          read_by_researcher?: boolean
          read_by_staff?: boolean
          researcher_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          proposal_id?: string | null
          read_by_researcher?: boolean
          read_by_staff?: boolean
          researcher_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          bio: string | null
          country: string | null
          created_at: string
          department: string | null
          email: string | null
          full_name: string
          id: string
          institution: string | null
          orcid: string | null
          phone: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          country?: string | null
          created_at?: string
          department?: string | null
          email?: string | null
          full_name?: string
          id: string
          institution?: string | null
          orcid?: string | null
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          bio?: string | null
          country?: string | null
          created_at?: string
          department?: string | null
          email?: string | null
          full_name?: string
          id?: string
          institution?: string | null
          orcid?: string | null
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          created_at: string
          end_date: string | null
          id: string
          latest_update: string | null
          progress: number
          proposal_id: string | null
          researcher_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date?: string | null
          id?: string
          latest_update?: string | null
          progress?: number
          proposal_id?: string | null
          researcher_id: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string | null
          id?: string
          latest_update?: string | null
          progress?: number
          proposal_id?: string | null
          researcher_id?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: true
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      proposals: {
        Row: {
          affiliation: NonNullable<Json>
          applicant: NonNullable<Json>
          budget_amount: number | null
          budget_currency: string
          budget_notes: string | null
          category: string | null
          created_at: string
          current_step: number
          decided_at: string | null
          decision_note: string | null
          duration_months: number | null
          id: string
          methodology: string | null
          objectives: string | null
          reference: string
          researcher_id: string
          revision_note: string | null
          revision_response: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["proposal_status"]
          submitted_at: string | null
          summary: string | null
          timeline_notes: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliation?: NonNullable<Json>
          applicant?: NonNullable<Json>
          budget_amount?: number | null
          budget_currency?: string
          budget_notes?: string | null
          category?: string | null
          created_at?: string
          current_step?: number
          decided_at?: string | null
          decision_note?: string | null
          duration_months?: number | null
          id?: string
          methodology?: string | null
          objectives?: string | null
          reference?: string
          researcher_id: string
          revision_note?: string | null
          revision_response?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["proposal_status"]
          submitted_at?: string | null
          summary?: string | null
          timeline_notes?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          affiliation?: NonNullable<Json>
          applicant?: NonNullable<Json>
          budget_amount?: number | null
          budget_currency?: string
          budget_notes?: string | null
          category?: string | null
          created_at?: string
          current_step?: number
          decided_at?: string | null
          decision_note?: string | null
          duration_months?: number | null
          id?: string
          methodology?: string | null
          objectives?: string | null
          reference?: string
          researcher_id?: string
          revision_note?: string | null
          revision_response?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["proposal_status"]
          submitted_at?: string | null
          summary?: string | null
          timeline_notes?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviewer_assignments: {
        Row: {
          assigned_by: string | null
          comments: string | null
          completed_at: string | null
          created_at: string
          id: string
          proposal_id: string
          recommendation: string | null
          reviewer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          comments?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          proposal_id: string
          recommendation?: string | null
          reviewer_id: string
          status?: string
        }
        Update: {
          assigned_by?: string | null
          comments?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          proposal_id?: string
          recommendation?: string | null
          reviewer_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviewer_assignments_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_transition: {
        Args: {
          _id: string
          _note?: string
          _to: Database["public"]["Enums"]["proposal_status"]
        }
        Returns: undefined
      }
      assign_reviewer: {
        Args: { _proposal: string; _reviewer: string }
        Returns: undefined
      }
      claim_first_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_assigned_reviewer: { Args: { _proposal: string }; Returns: boolean }
      log_action: {
        Args: { _action: string; _details?: Json; _entity: string; _id: string }
        Returns: undefined
      }
      notify: {
        Args: { _body: string; _link: string; _title: string; _user: string }
        Returns: undefined
      }
      notify_admins: {
        Args: { _body: string; _link: string; _title: string }
        Returns: undefined
      }
      set_user_role: {
        Args: {
          _grant: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user: string
        }
        Returns: undefined
      }
      submit_proposal: { Args: { _id: string }; Returns: undefined }
      submit_review: {
        Args: {
          _assignment: string
          _comments: string
          _recommendation: string
        }
        Returns: undefined
      }
      unassign_reviewer: { Args: { _assignment: string }; Returns: undefined }
      withdraw_proposal: { Args: { _id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "reviewer" | "researcher"
      project_status: "active" | "on_hold" | "completed"
      proposal_status:
        | "draft"
        | "submitted"
        | "under_review"
        | "revision_requested"
        | "approved"
        | "rejected"
        | "withdrawn"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "reviewer", "researcher"],
      project_status: ["active", "on_hold", "completed"],
      proposal_status: [
        "draft",
        "submitted",
        "under_review",
        "revision_requested",
        "approved",
        "rejected",
        "withdrawn",
      ],
    },
  },
} as const
