export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15";
  };
  public: {
    Tables: {
      businesses: {
        Row: {
          contact_email: string | null;
          contact_phone: string | null;
          created_at: string;
          districts: Database["public"]["Enums"]["haryana_district"][];
          id: string;
          name: string;
          owner_user_id: string;
        };
        Insert: {
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          districts?: Database["public"]["Enums"]["haryana_district"][];
          id?: string;
          name: string;
          owner_user_id: string;
        };
        Update: {
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          districts?: Database["public"]["Enums"]["haryana_district"][];
          id?: string;
          name?: string;
          owner_user_id?: string;
        };
        Relationships: [];
      };
      departments: {
        Row: {
          code: Database["public"]["Enums"]["cer_department"];
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          review_period_days: number;
          updated_at: string;
        };
        Insert: {
          code: Database["public"]["Enums"]["cer_department"];
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          review_period_days?: number;
          updated_at?: string;
        };
        Update: {
          code?: Database["public"]["Enums"]["cer_department"];
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          review_period_days?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          created_at: string;
          id: string;
          message: string;
          project_id: string | null;
          read: boolean;
          type: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          message: string;
          project_id?: string | null;
          read?: boolean;
          type: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          message?: string;
          project_id?: string | null;
          read?: boolean;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          department_id: string | null;
          district: Database["public"]["Enums"]["haryana_district"] | null;
          email: string | null;
          full_name: string;
          id: string;
          org_name: string | null;
          phone: string | null;
          requested_role: Database["public"]["Enums"]["app_role"] | null;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["account_status"];
        };
        Insert: {
          created_at?: string;
          department_id?: string | null;
          district?: Database["public"]["Enums"]["haryana_district"] | null;
          email?: string | null;
          full_name?: string;
          id: string;
          org_name?: string | null;
          phone?: string | null;
          requested_role?: Database["public"]["Enums"]["app_role"] | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["account_status"];
        };
        Update: {
          created_at?: string;
          department_id?: string | null;
          district?: Database["public"]["Enums"]["haryana_district"] | null;
          email?: string | null;
          full_name?: string;
          id?: string;
          org_name?: string | null;
          phone?: string | null;
          requested_role?: Database["public"]["Enums"]["app_role"] | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["account_status"];
        };
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
        ];
      };
      progress_update_reviews: {
        Row: {
          action: Database["public"]["Enums"]["review_action"];
          comments: string | null;
          created_at: string;
          department_code: Database["public"]["Enums"]["cer_department"];
          id: string;
          media_urls: string[] | null;
          project_id: string;
          response_deadline: string | null;
          reviewer_user_id: string | null;
          title: string | null;
          update_id: string;
        };
        Insert: {
          action: Database["public"]["Enums"]["review_action"];
          comments?: string | null;
          created_at?: string;
          department_code: Database["public"]["Enums"]["cer_department"];
          id?: string;
          media_urls?: string[] | null;
          project_id: string;
          response_deadline?: string | null;
          reviewer_user_id?: string | null;
          title?: string | null;
          update_id: string;
        };
        Update: {
          action?: Database["public"]["Enums"]["review_action"];
          comments?: string | null;
          created_at?: string;
          department_code?: Database["public"]["Enums"]["cer_department"];
          id?: string;
          media_urls?: string[] | null;
          project_id?: string;
          response_deadline?: string | null;
          reviewer_user_id?: string | null;
          title?: string | null;
          update_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "progress_update_reviews_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "progress_update_reviews_update_id_fkey";
            columns: ["update_id"];
            isOneToOne: false;
            referencedRelation: "progress_updates";
            referencedColumns: ["id"];
          },
        ];
      };
      progress_updates: {
        Row: {
          auto_approved: boolean;
          business_responded_at: string | null;
          business_response: string | null;
          business_user_id: string;
          created_at: string;
          description: string;
          id: string;
          media_urls: string[];
          milestone: Database["public"]["Enums"]["milestone_kind"];
          progress_percent: number;
          project_id: string;
          review_deadline: string | null;
          review_thread: Json;
          update_date: string;
          verification_status: Database["public"]["Enums"]["verification_status"];
          verified_at: string | null;
          verified_by: string | null;
          verifier_comment: string | null;
        };
        Insert: {
          auto_approved?: boolean;
          business_responded_at?: string | null;
          business_response?: string | null;
          business_user_id: string;
          created_at?: string;
          description?: string;
          id?: string;
          media_urls?: string[];
          milestone: Database["public"]["Enums"]["milestone_kind"];
          progress_percent?: number;
          project_id: string;
          review_deadline?: string | null;
          review_thread?: Json;
          update_date?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
          verified_by?: string | null;
          verifier_comment?: string | null;
        };
        Update: {
          auto_approved?: boolean;
          business_responded_at?: string | null;
          business_response?: string | null;
          business_user_id?: string;
          created_at?: string;
          description?: string;
          id?: string;
          media_urls?: string[];
          milestone?: Database["public"]["Enums"]["milestone_kind"];
          progress_percent?: number;
          project_id?: string;
          review_deadline?: string | null;
          review_thread?: Json;
          update_date?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
          verified_by?: string | null;
          verifier_comment?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "progress_updates_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_status_history: {
        Row: {
          action: Database["public"]["Enums"]["status_change_action"];
          created_at: string;
          id: string;
          new_approval_status: Database["public"]["Enums"]["approval_status"] | null;
          new_project_status: Database["public"]["Enums"]["project_status"] | null;
          officer_department: string | null;
          officer_name: string;
          officer_user_id: string;
          previous_approval_status: Database["public"]["Enums"]["approval_status"] | null;
          previous_project_status: Database["public"]["Enums"]["project_status"] | null;
          project_id: string;
          reason: string | null;
          remarks: string | null;
        };
        Insert: {
          action: Database["public"]["Enums"]["status_change_action"];
          created_at?: string;
          id?: string;
          new_approval_status?: Database["public"]["Enums"]["approval_status"] | null;
          new_project_status?: Database["public"]["Enums"]["project_status"] | null;
          officer_department?: string | null;
          officer_name: string;
          officer_user_id: string;
          previous_approval_status?: Database["public"]["Enums"]["approval_status"] | null;
          previous_project_status?: Database["public"]["Enums"]["project_status"] | null;
          project_id: string;
          reason?: string | null;
          remarks?: string | null;
        };
        Update: {
          action?: Database["public"]["Enums"]["status_change_action"];
          created_at?: string;
          id?: string;
          new_approval_status?: Database["public"]["Enums"]["approval_status"] | null;
          new_project_status?: Database["public"]["Enums"]["project_status"] | null;
          officer_department?: string | null;
          officer_name?: string;
          officer_user_id?: string;
          previous_approval_status?: Database["public"]["Enums"]["approval_status"] | null;
          previous_project_status?: Database["public"]["Enums"]["project_status"] | null;
          project_id?: string;
          reason?: string | null;
          remarks?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_status_history_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          allocated_budget: number;
          approval_status: Database["public"]["Enums"]["approval_status"];
          archived_at: string | null;
          assigned_business_id: string | null;
          category: Database["public"]["Enums"]["cer_category"];
          created_at: string;
          created_by: string | null;
          description: string;
          district: Database["public"]["Enums"]["haryana_district"];
          estimated_budget: number;
          expected_completion: string | null;
          government_department: string | null;
          gps_lat: number | null;
          gps_lng: number | null;
          id: string;
          owning_department: Database["public"]["Enums"]["cer_department"] | null;
          pending_department: string | null;
          project_code: string;
          project_status: Database["public"]["Enums"]["project_status"];
          proposal_source: Database["public"]["Enums"]["proposal_source"];
          reassignment_reason: string | null;
          reassignment_requested_at: string | null;
          title: string;
          updated_at: string;
          village_town: string | null;
        };
        Insert: {
          allocated_budget?: number;
          approval_status?: Database["public"]["Enums"]["approval_status"];
          archived_at?: string | null;
          assigned_business_id?: string | null;
          category: Database["public"]["Enums"]["cer_category"];
          created_at?: string;
          created_by?: string | null;
          description?: string;
          district: Database["public"]["Enums"]["haryana_district"];
          estimated_budget?: number;
          expected_completion?: string | null;
          government_department?: string | null;
          gps_lat?: number | null;
          gps_lng?: number | null;
          id?: string;
          owning_department?: Database["public"]["Enums"]["cer_department"] | null;
          pending_department?: string | null;
          project_code: string;
          project_status?: Database["public"]["Enums"]["project_status"];
          proposal_source?: Database["public"]["Enums"]["proposal_source"];
          reassignment_reason?: string | null;
          reassignment_requested_at?: string | null;
          title: string;
          updated_at?: string;
          village_town?: string | null;
        };
        Update: {
          allocated_budget?: number;
          approval_status?: Database["public"]["Enums"]["approval_status"];
          archived_at?: string | null;
          assigned_business_id?: string | null;
          category?: Database["public"]["Enums"]["cer_category"];
          created_at?: string;
          created_by?: string | null;
          description?: string;
          district?: Database["public"]["Enums"]["haryana_district"];
          estimated_budget?: number;
          expected_completion?: string | null;
          government_department?: string | null;
          gps_lat?: number | null;
          gps_lng?: number | null;
          id?: string;
          owning_department?: Database["public"]["Enums"]["cer_department"] | null;
          pending_department?: string | null;
          project_code?: string;
          project_status?: Database["public"]["Enums"]["project_status"];
          proposal_source?: Database["public"]["Enums"]["proposal_source"];
          reassignment_reason?: string | null;
          reassignment_requested_at?: string | null;
          title?: string;
          updated_at?: string;
          village_town?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "projects_assigned_business_id_fkey";
            columns: ["assigned_business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_delete_user: { Args: { _target: string }; Returns: undefined };
      admin_update_user: {
        Args: {
          _department_id: string;
          _district: string;
          _full_name: string;
          _is_admin: boolean;
          _org_name: string;
          _phone: string;
          _role: string;
          _status: string;
          _target: string;
        };
        Returns: undefined;
      };
      approve_account: {
        Args: {
          _note?: string;
          _role: Database["public"]["Enums"]["app_role"];
          _target: string;
        };
        Returns: undefined;
      };
      department_for_category: {
        Args: { _cat: Database["public"]["Enums"]["cer_category"] };
        Returns: Database["public"]["Enums"]["cer_department"];
      };
      reject_account: {
        Args: { _note?: string; _target: string };
        Returns: undefined;
      };
      reject_reassignment: { Args: { _project_id: string }; Returns: undefined };
      request_reassignment: {
        Args: { _project_id: string; _reason?: string };
        Returns: undefined;
      };
      resolve_reassignment: {
        Args: { _project_id: string };
        Returns: undefined;
      };
      respond_to_review: {
        Args: { _response: string; _update_id: string; _media?: string[] };
        Returns: undefined;
      };
    };
    Enums: {
      account_status: "pending" | "approved" | "rejected";
      app_role: "government" | "business" | "department" | "admin";
      approval_status: "under_approval" | "approved" | "rejected" | "needs_revision";
      cer_category:
        | "Drinking Water"
        | "Sanitation"
        | "Education"
        | "Healthcare"
        | "Environment & Plantation"
        | "Skill Development"
        | "Rural Infrastructure"
        | "Renewable Energy"
        | "Community Buildings"
        | "Women Empowerment"
        | "Livelihood Development"
        | "Waste Management"
        | "Biodiversity Conservation"
        | "Sports Infrastructure"
        | "Digital Infrastructure";
      cer_department:
        | "environment_forest"
        | "rural_development"
        | "urban_local_bodies"
        | "public_health_engineering"
        | "education"
        | "health_family_welfare"
        | "renewable_energy"
        | "women_child_development"
        | "skill_development"
        | "sports_youth_affairs";
      haryana_district:
        | "Ambala"
        | "Bhiwani"
        | "Charkhi Dadri"
        | "Faridabad"
        | "Fatehabad"
        | "Gurugram"
        | "Hansi"
        | "Hisar"
        | "Jhajjar"
        | "Jind"
        | "Kaithal"
        | "Karnal"
        | "Kurukshetra"
        | "Mahendragarh"
        | "Nuh"
        | "Palwal"
        | "Panchkula"
        | "Panipat"
        | "Rewari"
        | "Rohtak"
        | "Sirsa"
        | "Sonipat"
        | "Yamunanagar";
      milestone_kind:
        | "Project Assigned"
        | "Site Handover"
        | "Work Started"
        | "Procurement Completed"
        | "Construction Started"
        | "25% Complete"
        | "50% Complete"
        | "75% Complete"
        | "Work Completed"
        | "Final Inspection"
        | "Project Closed";
      project_status:
        "proposed" | "approved" | "assigned" | "in_progress" | "completed" | "archived";
      proposal_source: "government" | "business" | "community";
      review_action: "objection" | "info_request" | "comment" | "auto_approved";
      status_change_action:
        | "approve"
        | "revert_to_under_approval"
        | "reject"
        | "request_modifications"
        | "assign"
        | "other"
        | "reopen"
        | "resubmit"
        | "work_started"
        | "completed"
        | "decline";
      verification_status: "pending" | "approved" | "rejected" | "info_requested" | "auto_approved";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      account_status: ["pending", "approved", "rejected"],
      app_role: ["government", "business", "department", "admin"],
      approval_status: ["under_approval", "approved", "rejected", "needs_revision"],
      cer_category: [
        "Drinking Water",
        "Sanitation",
        "Education",
        "Healthcare",
        "Environment & Plantation",
        "Skill Development",
        "Rural Infrastructure",
        "Renewable Energy",
        "Community Buildings",
        "Women Empowerment",
        "Livelihood Development",
        "Waste Management",
        "Biodiversity Conservation",
        "Sports Infrastructure",
        "Digital Infrastructure",
      ],
      cer_department: [
        "environment_forest",
        "rural_development",
        "urban_local_bodies",
        "public_health_engineering",
        "education",
        "health_family_welfare",
        "renewable_energy",
        "women_child_development",
        "skill_development",
        "sports_youth_affairs",
      ],
      haryana_district: [
        "Ambala",
        "Bhiwani",
        "Charkhi Dadri",
        "Faridabad",
        "Fatehabad",
        "Gurugram",
        "Hansi",
        "Hisar",
        "Jhajjar",
        "Jind",
        "Kaithal",
        "Karnal",
        "Kurukshetra",
        "Mahendragarh",
        "Nuh",
        "Palwal",
        "Panchkula",
        "Panipat",
        "Rewari",
        "Rohtak",
        "Sirsa",
        "Sonipat",
        "Yamunanagar",
      ],
      milestone_kind: [
        "Project Assigned",
        "Site Handover",
        "Work Started",
        "Procurement Completed",
        "Construction Started",
        "25% Complete",
        "50% Complete",
        "75% Complete",
        "Work Completed",
        "Final Inspection",
        "Project Closed",
      ],
      project_status: ["proposed", "approved", "assigned", "in_progress", "completed", "archived"],
      proposal_source: ["government", "business", "community"],
      review_action: ["objection", "info_request", "comment", "auto_approved"],
      status_change_action: [
        "approve",
        "revert_to_under_approval",
        "reject",
        "request_modifications",
        "assign",
        "other",
        "reopen",
        "resubmit",
        "work_started",
        "completed",
        "decline",
      ],
      verification_status: ["pending", "approved", "rejected", "info_requested", "auto_approved"],
    },
  },
} as const;
