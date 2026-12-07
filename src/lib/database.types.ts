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
      email_reviews: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          id: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details: NonNullable<Json>
          id?: string
          state?: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mailbox_connections: {
        Row: {
          address: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          user_id: string
        }
        Update: {
          address?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mailbox_connections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          job_id: string
          message: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          job_id: string
          message: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          job_id?: string
          message?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_job_id_fkey"
            columns: ["user_id", "job_id"]
            isOneToOne: true
            referencedRelation: "reminder_jobs"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      phone_verifications: {
        Row: {
          consented_at: string | null
          created_at: string
          phone_e164: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          consented_at?: string | null
          created_at?: string
          phone_e164: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          consented_at?: string | null
          created_at?: string
          phone_e164?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phone_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          onboarding_completed: boolean
          timezone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          onboarding_completed?: boolean
          timezone: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          onboarding_completed?: boolean
          timezone?: string
          user_id?: string
        }
        Relationships: []
      }
      reminder_deliveries: {
        Row: {
          attempt: number
          created_at: string
          id: string
          job_id: string
          outcome: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt: number
          created_at?: string
          id?: string
          job_id: string
          outcome: string
          user_id: string
        }
        Update: {
          attempt?: number
          created_at?: string
          id?: string
          job_id?: string
          outcome?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "reminder_deliveries_user_id_job_id_fkey"
            columns: ["user_id", "job_id"]
            isOneToOne: false
            referencedRelation: "reminder_jobs"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      reminder_jobs: {
        Row: {
          channel: string
          created_at: string
          id: string
          language: string
          retry_at: string | null
          scheduled_at: string
          state: string
          subscription_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          id?: string
          language: string
          retry_at?: string | null
          scheduled_at: string
          state?: string
          subscription_id: string
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          id?: string
          language?: string
          retry_at?: string | null
          scheduled_at?: string
          state?: string
          subscription_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "reminder_jobs_user_id_subscription_id_fkey"
            columns: ["user_id", "subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      subscription_history: {
        Row: {
          created_at: string
          event_text: string
          id: string
          subscription_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_text: string
          id?: string
          subscription_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_text?: string
          id?: string
          subscription_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "subscription_history_user_id_subscription_id_fkey"
            columns: ["user_id", "subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount: number | null
          created_at: string
          currency: string
          cutoff_date: string | null
          cutoff_time: string | null
          cutoff_timezone: string | null
          frequency: string | null
          id: string
          language: string | null
          lead_days: number | null
          name: string
          next_charge_date: string | null
          next_charge_time: string | null
          next_charge_timezone: string | null
          plan: string
          provider_url: string | null
          send_time: string
          source: NonNullable<Json>
          status: string
          trial_end_date: string | null
          trial_end_time: string | null
          trial_end_timezone: string | null
          user_id: string
          whatsapp_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          currency: string
          cutoff_date?: string | null
          cutoff_time?: string | null
          cutoff_timezone?: string | null
          frequency?: string | null
          id?: string
          language?: string | null
          lead_days?: number | null
          name: string
          next_charge_date?: string | null
          next_charge_time?: string | null
          next_charge_timezone?: string | null
          plan: string
          provider_url?: string | null
          send_time: string
          source: NonNullable<Json>
          status: string
          trial_end_date?: string | null
          trial_end_time?: string | null
          trial_end_timezone?: string | null
          user_id: string
          whatsapp_enabled?: boolean
        }
        Update: {
          amount?: number | null
          created_at?: string
          currency?: string
          cutoff_date?: string | null
          cutoff_time?: string | null
          cutoff_timezone?: string | null
          frequency?: string | null
          id?: string
          language?: string | null
          lead_days?: number | null
          name?: string
          next_charge_date?: string | null
          next_charge_time?: string | null
          next_charge_timezone?: string | null
          plan?: string
          provider_url?: string | null
          send_time?: string
          source?: NonNullable<Json>
          status?: string
          trial_end_date?: string | null
          trial_end_time?: string | null
          trial_end_timezone?: string | null
          user_id?: string
          whatsapp_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          created_at: string
          email_enabled: boolean
          in_app_enabled: boolean
          language: string
          lead_days: number
          user_id: string
          whatsapp_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_enabled?: boolean
          in_app_enabled?: boolean
          language: string
          lead_days: number
          user_id: string
          whatsapp_enabled?: boolean
        }
        Update: {
          created_at?: string
          email_enabled?: boolean
          in_app_enabled?: boolean
          language?: string
          lead_days?: number
          user_id?: string
          whatsapp_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
