/**
 * Supabase database typings.
 *
 * Hand-written to match `supabase/migrations/*_initial_schema.sql`. Keep in
 * sync with the schema — or regenerate with:
 *
 *   supabase gen types typescript --project-id <id> --schema public > src/types/database.ts
 *
 * `Database` is the canonical export used by `createClient<Database>()` in
 * `src/lib/supabase/{client,server,admin,middleware}.ts`.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

// ---------------------------------------------------------------------
// String-literal unions corresponding to Postgres CHECK constraints.
// (CHECK constraints aren't real Postgres enums; we expose them as enum
// types in the `Enums` section anyway for ergonomic consumer code.)
// ---------------------------------------------------------------------

export type WorkspaceMemberRole = "owner" | "manager" | "creator" | "editor" | "uploader";

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type TaskStatus =
  | "pending"
  | "in_progress"
  | "review"
  | "revision_needed"
  | "approved"
  | "upload_ready"
  | "completed"
  | "blocked"
  | "cancelled";

export type TaskWorkflowStage =
  | "idea"
  | "script"
  | "ai_generate"
  | "edit"
  | "thumbnail"
  | "review"
  | "upload"
  | "done";

export type NotificationType =
  | "task_assigned"
  | "revision_requested"
  | "approval_received"
  | "deadline_warning"
  | "upload_ready"
  | "workflow_blocked"
  | "general";

export type NotificationPriority = "low" | "medium" | "high" | "critical";

// ---------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          avatar_url: string | null;
          reputation_points: number | null;
          progress_score: number | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          avatar_url?: string | null;
          reputation_points?: number | null;
          progress_score?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          avatar_url?: string | null;
          reputation_points?: number | null;
          progress_score?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "users_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      workspaces: {
        Row: {
          id: string;
          owner_id: string | null;
          name: string;
          slug: string;
          logo_url: string | null;
          description: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          owner_id?: string | null;
          name: string;
          slug: string;
          logo_url?: string | null;
          description?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          owner_id?: string | null;
          name?: string;
          slug?: string;
          logo_url?: string | null;
          description?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "workspaces_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_members: {
        Row: {
          id: string;
          workspace_id: string | null;
          user_id: string | null;
          role: WorkspaceMemberRole;
          invited_by: string | null;
          joined_at: string | null;
        };
        Insert: {
          id?: string;
          workspace_id?: string | null;
          user_id?: string | null;
          role: WorkspaceMemberRole;
          invited_by?: string | null;
          joined_at?: string | null;
        };
        Update: {
          id?: string;
          workspace_id?: string | null;
          user_id?: string | null;
          role?: WorkspaceMemberRole;
          invited_by?: string | null;
          joined_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_members_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_invitations: {
        Row: {
          id: string;
          workspace_id: string | null;
          email: string;
          role: string;
          token: string;
          invited_by: string | null;
          expires_at: string;
          accepted_at: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          workspace_id?: string | null;
          email: string;
          role: string;
          token: string;
          invited_by?: string | null;
          expires_at: string;
          accepted_at?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          workspace_id?: string | null;
          email?: string;
          role?: string;
          token?: string;
          invited_by?: string | null;
          expires_at?: string;
          accepted_at?: string | null;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_invitations_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          workspace_id: string | null;
          assigned_to: string | null;
          created_by: string | null;
          title: string;
          description: string | null;
          priority: TaskPriority | null;
          status: TaskStatus | null;
          workflow_stage: TaskWorkflowStage | null;
          due_date: string | null;
          completed_at: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          workspace_id?: string | null;
          assigned_to?: string | null;
          created_by?: string | null;
          title: string;
          description?: string | null;
          priority?: TaskPriority | null;
          status?: TaskStatus | null;
          workflow_stage?: TaskWorkflowStage | null;
          due_date?: string | null;
          completed_at?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          workspace_id?: string | null;
          assigned_to?: string | null;
          created_by?: string | null;
          title?: string;
          description?: string | null;
          priority?: TaskPriority | null;
          status?: TaskStatus | null;
          workflow_stage?: TaskWorkflowStage | null;
          due_date?: string | null;
          completed_at?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      task_comments: {
        Row: {
          id: string;
          task_id: string | null;
          user_id: string | null;
          comment: string;
          is_revision_request: boolean | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          task_id?: string | null;
          user_id?: string | null;
          comment: string;
          is_revision_request?: boolean | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          task_id?: string | null;
          user_id?: string | null;
          comment?: string;
          is_revision_request?: boolean | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "task_comments_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_comments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      task_uploads: {
        Row: {
          id: string;
          task_id: string | null;
          workspace_id: string | null;
          uploaded_by: string | null;
          file_name: string;
          file_url: string;
          file_type: string;
          file_size: number | null;
          expires_at: string | null;
          deleted_at: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          task_id?: string | null;
          workspace_id?: string | null;
          uploaded_by?: string | null;
          file_name: string;
          file_url: string;
          file_type: string;
          file_size?: number | null;
          expires_at?: string | null;
          deleted_at?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          task_id?: string | null;
          workspace_id?: string | null;
          uploaded_by?: string | null;
          file_name?: string;
          file_url?: string;
          file_type?: string;
          file_size?: number | null;
          expires_at?: string | null;
          deleted_at?: string | null;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "task_uploads_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_uploads_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_uploads_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string | null;
          workspace_id: string | null;
          title: string;
          message: string;
          type: NotificationType | null;
          priority: NotificationPriority | null;
          read_status: boolean | null;
          action_url: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          workspace_id?: string | null;
          title: string;
          message: string;
          type?: NotificationType | null;
          priority?: NotificationPriority | null;
          read_status?: boolean | null;
          action_url?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          workspace_id?: string | null;
          title?: string;
          message?: string;
          type?: NotificationType | null;
          priority?: NotificationPriority | null;
          read_status?: boolean | null;
          action_url?: string | null;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_logs: {
        Row: {
          id: string;
          workspace_id: string | null;
          user_id: string | null;
          action: string;
          target_type: string | null;
          target_id: string | null;
          metadata: Json | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          workspace_id?: string | null;
          user_id?: string | null;
          action: string;
          target_type?: string | null;
          target_id?: string | null;
          metadata?: Json | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          workspace_id?: string | null;
          user_id?: string | null;
          action?: string;
          target_type?: string | null;
          target_id?: string | null;
          metadata?: Json | null;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "activity_logs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      reputation_logs: {
        Row: {
          id: string;
          user_id: string | null;
          workspace_id: string | null;
          points: number;
          reason: string;
          given_by: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          workspace_id?: string | null;
          points: number;
          reason: string;
          given_by?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          workspace_id?: string | null;
          points?: number;
          reason?: string;
          given_by?: string | null;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reputation_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reputation_logs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reputation_logs_given_by_fkey";
            columns: ["given_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      upload_daily_limits: {
        Row: {
          id: string;
          workspace_id: string | null;
          user_id: string | null;
          date: string | null;
          video_count: number | null;
          image_count: number | null;
        };
        Insert: {
          id?: string;
          workspace_id?: string | null;
          user_id?: string | null;
          date?: string | null;
          video_count?: number | null;
          image_count?: number | null;
        };
        Update: {
          id?: string;
          workspace_id?: string | null;
          user_id?: string | null;
          date?: string | null;
          video_count?: number | null;
          image_count?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "upload_daily_limits_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "upload_daily_limits_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      calculate_progress_score: {
        Args: {
          user_uuid: string;
          workspace_uuid: string;
        };
        Returns: number;
      };
      update_updated_at: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
    };
    Enums: {
      workspace_member_role: WorkspaceMemberRole;
      task_priority: TaskPriority;
      task_status: TaskStatus;
      task_workflow_stage: TaskWorkflowStage;
      notification_type: NotificationType;
      notification_priority: NotificationPriority;
    };
    CompositeTypes: Record<never, never>;
  };
};

// ---------------------------------------------------------------------
// Convenience helpers
// ---------------------------------------------------------------------

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];

export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];

export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];

// Per-table aliases for ergonomic imports.
export type User = Tables<"users">;
export type Workspace = Tables<"workspaces">;
export type WorkspaceMember = Tables<"workspace_members">;
export type WorkspaceInvitation = Tables<"workspace_invitations">;
export type Task = Tables<"tasks">;
export type TaskComment = Tables<"task_comments">;
export type TaskUpload = Tables<"task_uploads">;
export type Notification = Tables<"notifications">;
export type ActivityLog = Tables<"activity_logs">;
export type ReputationLog = Tables<"reputation_logs">;
export type UploadDailyLimit = Tables<"upload_daily_limits">;
