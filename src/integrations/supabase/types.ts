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
      sentinel_live_incidents: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approved_via: string | null
          created_at: string
          diagnosis: string
          dispatched_at: string | null
          evidence: NonNullable<Json>
          execution_message: string
          execution_reported_at: string | null
          id: string
          investigation_expires_at: string
          model: string
          rejected_at: string | null
          rejected_by: string | null
          resolved_at: string | null
          severity: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approved_via?: string | null
          created_at?: string
          diagnosis?: string
          dispatched_at?: string | null
          evidence: NonNullable<Json>
          execution_message?: string
          execution_reported_at?: string | null
          id?: string
          investigation_expires_at?: string
          model?: string
          rejected_at?: string | null
          rejected_by?: string | null
          resolved_at?: string | null
          severity?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approved_via?: string | null
          created_at?: string
          diagnosis?: string
          dispatched_at?: string | null
          evidence?: NonNullable<Json>
          execution_message?: string
          execution_reported_at?: string | null
          id?: string
          investigation_expires_at?: string
          model?: string
          rejected_at?: string | null
          rejected_by?: string | null
          resolved_at?: string | null
          severity?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sentinel_settings: {
        Row: {
          adaption_key_encrypted: string | null
          ai_provider: string
          gemini_key_encrypted: string | null
          pending_recovery: boolean
          updated_at: string
          user_id: string
          webhook_token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          adaption_key_encrypted?: string | null
          ai_provider?: string
          gemini_key_encrypted?: string | null
          pending_recovery?: boolean
          updated_at?: string
          user_id: string
          webhook_token_hash?: string | null
        }
        Update: {
          adaption_key_encrypted?: string | null
          ai_provider?: string
          gemini_key_encrypted?: string | null
          pending_recovery?: boolean
          updated_at?: string
          user_id?: string
          webhook_token_hash?: string | null
        }
        Relationships: []
      }
      sentinel_telemetry: {
        Row: {
          cpu: number
          created_at: string
          error_rate: number
          id: string
          latency: number
          memory: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cpu: number
          created_at?: string
          error_rate?: number
          id?: string
          latency: number
          memory: number
          user_id: string
        }
        Update: {
          cpu?: number
          created_at?: string
          error_rate?: number
          id?: string
          latency?: number
          memory?: number
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      sentinel_approve_live_recovery: {
        Args: { incident_id: string }
        Returns: boolean
      }
      sentinel_consume_live_recovery: {
        Args: { owner_id: string }
        Returns: string
      }
      sentinel_escalate_minor_incident: {
        Args: { new_evidence: Json; owner_id: string }
        Returns: string
      }
      sentinel_finish_live_investigation: {
        Args: {
          incident_id: string
          investigation_ok: boolean
          owner_id: string
          result_diagnosis: string
          result_model: string
        }
        Returns: boolean
      }
      sentinel_reject_live_incident: {
        Args: { incident_id: string }
        Returns: boolean
      }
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
