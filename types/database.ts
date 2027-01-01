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
      aspirations: {
        Row: {
          admin_note: string | null
          anonymous: boolean
          author_name: string | null
          category: string
          created_at: string
          id: string
          message: string
          reviewed_at: string | null
          status: string
          target_unit: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          anonymous?: boolean
          author_name?: string | null
          category: string
          created_at?: string
          id?: string
          message: string
          reviewed_at?: string | null
          status?: string
          target_unit?: string
        }
        Update: {
          admin_note?: string | null
          anonymous?: boolean
          author_name?: string | null
          category?: string
          created_at?: string
          id?: string
          message?: string
          reviewed_at?: string | null
          status?: string
          target_unit?: string
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          created_at: string
          deskripsi: string
          dibuat_oleh: string | null
          event_end: string | null
          event_start: string
          id: string
          judul: string
          lokasi: string
          penyelenggara_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deskripsi?: string
          dibuat_oleh?: string | null
          event_end?: string | null
          event_start: string
          id?: string
          judul: string
          lokasi: string
          penyelenggara_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deskripsi?: string
          dibuat_oleh?: string | null
          event_end?: string | null
          event_start?: string
          id?: string
          judul?: string
          lokasi?: string
          penyelenggara_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_penyelenggara_id_fkey"
            columns: ["penyelenggara_id"]
            isOneToOne: false
            referencedRelation: "ormawa"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          aktif: boolean
          bentuk: string | null
          created_at: string
          id: string
          jenis: string
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          bentuk?: string | null
          created_at?: string
          id?: string
          jenis: string
          nama: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          bentuk?: string | null
          created_at?: string
          id?: string
          jenis?: string
          nama?: string
          updated_at?: string
        }
        Relationships: []
      }
      ormawa: {
        Row: {
          aktif: boolean
          created_at: string
          id: string
          kode: string
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          id?: string
          kode: string
          nama: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          id?: string
          kode?: string
          nama?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          nama_lengkap: string
          ormawa_id: string | null
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          id: string
          nama_lengkap?: string
          ormawa_id?: string | null
          role?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          nama_lengkap?: string
          ormawa_id?: string | null
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_ormawa_id_fkey"
            columns: ["ormawa_id"]
            isOneToOne: false
            referencedRelation: "ormawa"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_email_domains: {
        Row: {
          aktif: boolean
          created_at: string
          domain: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          domain: string
          id?: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          domain?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      work_submissions: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_submissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      works: {
        Row: {
          alasan_penolakan: string | null
          category_id: string
          created_at: string
          deskripsi: string
          id: string
          isi_puisi: string | null
          judul: string
          kontributor: string
          media_path: string | null
          pengunggah_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alasan_penolakan?: string | null
          category_id: string
          created_at?: string
          deskripsi: string
          id?: string
          isi_puisi?: string | null
          judul: string
          kontributor: string
          media_path?: string | null
          pengunggah_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          alasan_penolakan?: string | null
          category_id?: string
          created_at?: string
          deskripsi?: string
          id?: string
          isi_puisi?: string | null
          judul?: string
          kontributor?: string
          media_path?: string | null
          pengunggah_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "works_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "works_pengunggah_id_fkey"
            columns: ["pengunggah_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "works_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      app_ormawa: { Args: Record<PropertyKey, never>; Returns: string }
      app_role: { Args: Record<PropertyKey, never>; Returns: string }
      hook_before_user_created: { Args: { event: Json }; Returns: Json }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      jumlah_file_karya_lepas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      pastikan_profil: { Args: Record<PropertyKey, never>; Returns: undefined }
      review_karya: {
        Args: {
          p_alasan?: string
          p_id: string
          p_status: string
          p_updated_at: string
        }
        Returns: undefined
      }
      ubah_role: {
        Args: { p_ormawa_id?: string; p_role: string; p_user_id: string }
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
