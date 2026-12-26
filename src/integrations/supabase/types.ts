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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      daily_journals: {
        Row: {
          day: string
          owner_id: string
          state: Json
          targets: Json
          updated_at: string
        }
        Insert: {
          day: string
          owner_id: string
          state?: Json
          targets?: Json
          updated_at?: string
        }
        Update: {
          day?: string
          owner_id?: string
          state?: Json
          targets?: Json
          updated_at?: string
        }
        Relationships: []
      }
      imported_recipes: {
        Row: {
          created_at: string
          id: string
          import_id: string
          owner_id: string
          recipe: Json
          recipe_index: number
        }
        Insert: {
          created_at?: string
          id?: string
          import_id: string
          owner_id: string
          recipe: Json
          recipe_index: number
        }
        Update: {
          created_at?: string
          id?: string
          import_id?: string
          owner_id?: string
          recipe?: Json
          recipe_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "imported_recipes_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "recipe_pdf_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          display_name: string
          hydration_target: number
          id: string
          kcal_target: number
          meals_per_day: number
          target_weight: number
        }
        Insert: {
          display_name?: string
          hydration_target?: number
          id: string
          kcal_target?: number
          meals_per_day?: number
          target_weight?: number
        }
        Update: {
          display_name?: string
          hydration_target?: number
          id?: string
          kcal_target?: number
          meals_per_day?: number
          target_weight?: number
        }
        Relationships: []
      }
      recipe_pdf_imports: {
        Row: {
          created_at: string
          error_message: string | null
          file_hash: string
          file_name: string
          id: string
          owner_id: string
          original_result: Json | null
          page_count: number
          parts: Json | null
          provider_batch_id: string | null
          read_started_at: string | null
          result: Json | null
          status: string
          storage_path: string | null
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          file_hash: string
          file_name: string
          id?: string
          owner_id: string
          original_result?: Json | null
          page_count: number
          parts?: Json | null
          provider_batch_id?: string | null
          read_started_at?: string | null
          result?: Json | null
          status?: string
          storage_path?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          file_hash?: string
          file_name?: string
          id?: string
          owner_id?: string
          original_result?: Json | null
          page_count?: number
          parts?: Json | null
          provider_batch_id?: string | null
          read_started_at?: string | null
          result?: Json | null
          status?: string
          storage_path?: string | null
        }
        Relationships: []
      }
      recipe_photo_jobs: {
        Row: {
          accepted: boolean
          created_at: string
          error_message: string | null
          id: string
          import_id: string
          owner_id: string
          provider_request_id: string | null
          recipe_hash: string
          request_id: string
          status: string
          storage_path: string | null
        }
        Insert: {
          accepted?: boolean
          created_at?: string
          error_message?: string | null
          id?: string
          import_id: string
          owner_id: string
          provider_request_id?: string | null
          recipe_hash: string
          request_id: string
          status?: string
          storage_path?: string | null
        }
        Update: {
          accepted?: boolean
          created_at?: string
          error_message?: string | null
          id?: string
          import_id?: string
          owner_id?: string
          provider_request_id?: string | null
          recipe_hash?: string
          request_id?: string
          status?: string
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_photo_jobs_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "recipe_pdf_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          content: Json
          created_at: string
          id: string
          import_id: string | null
          owner_id: string
          position: number
          source: string
          updated_at: string
        }
        Insert: {
          content: Json
          created_at?: string
          id?: string
          import_id?: string | null
          owner_id: string
          position?: number
          source: string
          updated_at?: string
        }
        Update: {
          content?: Json
          created_at?: string
          id?: string
          import_id?: string | null
          owner_id?: string
          position?: number
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "recipe_pdf_imports"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_ai_usage: {
        Args: { p_kind: string }
        Returns: string
      }
      delete_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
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
