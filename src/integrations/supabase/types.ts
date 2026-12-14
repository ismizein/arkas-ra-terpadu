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
      activity_logs: {
        Row: {
          action: string
          created_at: string
          details: NonNullable<Json>
          entity: string
          id: string
          school_id: string
          user_id: string
          user_name: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          id?: string
          school_id: string
          user_id: string
          user_name?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          id?: string
          school_id?: string
          user_id?: string
          user_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_transactions: {
        Row: {
          activity_id: string
          bukti_path: string | null
          created_at: string
          created_by: string | null
          id: string
          jumlah: number
          metode: string
          nomor_bku: number | null
          nomor_bukti: string | null
          penerima: string
          pph: number
          ppn: number
          school_id: string
          tahun: number
          tanggal: string
          updated_at: string
          uraian: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          bukti_path?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          jumlah: number
          metode?: string
          nomor_bku?: number | null
          nomor_bukti?: string | null
          penerima: string
          pph?: number
          ppn?: number
          school_id: string
          tahun: number
          tanggal: string
          updated_at?: string
          uraian: string
        }
        Update: {
          activity_id?: string
          bukti_path?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          jumlah?: number
          metode?: string
          nomor_bku?: number | null
          nomor_bukti?: string | null
          penerima?: string
          pph?: number
          ppn?: number
          school_id?: string
          tahun?: number
          tanggal?: string
          updated_at?: string
          uraian?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_transactions_activity_fkey"
            columns: ["activity_id", "school_id", "tahun"]
            isOneToOne: false
            referencedRelation: "rkas_activities"
            referencedColumns: ["id", "school_id", "tahun"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          created_by: string | null
          file_path: string
          id: string
          judul: string
          kategori: string
          school_id: string
          tanggal: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_path: string
          id?: string
          judul: string
          kategori: string
          school_id: string
          tanggal: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_path?: string
          id?: string
          judul?: string
          kategori?: string
          school_id?: string
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      fund_receipts: {
        Row: {
          akun: string
          bukti_path: string | null
          created_at: string
          created_by: string | null
          id: string
          jumlah: number
          keterangan: string | null
          school_id: string
          sumber: string
          tahap: string
          tahun: number
          tanggal: string
        }
        ComputedFields: never
        Insert: {
          akun?: string
          bukti_path?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          jumlah: number
          keterangan?: string | null
          school_id: string
          sumber: string
          tahap?: string
          tahun: number
          tanggal: string
        }
        Update: {
          akun?: string
          bukti_path?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          jumlah?: number
          keterangan?: string | null
          school_id?: string
          sumber?: string
          tahap?: string
          tahun?: number
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "fund_receipts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          school_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          school_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          school_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      report_shares: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          label: string
          revoked_at: string | null
          school_id: string
          tahun: number
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          label?: string
          revoked_at?: string | null
          school_id: string
          tahun: number
          token: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          label?: string
          revoked_at?: string | null
          school_id?: string
          tahun?: number
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_shares_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      rkas: {
        Row: {
          catatan_persetujuan: string | null
          created_at: string
          created_by: string | null
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          tahun: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catatan_persetujuan?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          tahun: number
          updated_at?: string
        }
        Update: {
          catatan_persetujuan?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          tahun?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rkas_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      rkas_activities: {
        Row: {
          created_at: string
          deskripsi: string | null
          id: string
          komponen: string
          nama: string
          rkas_id: string
          school_id: string
          standar: string
          tahun: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deskripsi?: string | null
          id?: string
          komponen: string
          nama: string
          rkas_id: string
          school_id: string
          standar: string
          tahun: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          deskripsi?: string | null
          id?: string
          komponen?: string
          nama?: string
          rkas_id?: string
          school_id?: string
          standar?: string
          tahun?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rkas_activities_rkas_fkey"
            columns: ["rkas_id", "school_id", "tahun"]
            isOneToOne: false
            referencedRelation: "rkas"
            referencedColumns: ["id", "school_id", "tahun"]
          },
        ]
      }
      rkas_items: {
        Row: {
          activity_id: string
          created_at: string
          harga_satuan: number
          id: string
          satuan: string
          school_id: string
          tahun: number
          total: number | null
          updated_at: string
          uraian: string
          volume: number
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          harga_satuan: number
          id?: string
          satuan: string
          school_id: string
          tahun: number
          total?: never
          updated_at?: string
          uraian: string
          volume: number
        }
        Update: {
          activity_id?: string
          created_at?: string
          harga_satuan?: number
          id?: string
          satuan?: string
          school_id?: string
          tahun?: number
          total?: never
          updated_at?: string
          uraian?: string
          volume?: number
        }
        Relationships: [
          {
            foreignKeyName: "rkas_items_activity_fkey"
            columns: ["activity_id", "school_id", "tahun"]
            isOneToOne: false
            referencedRelation: "rkas_activities"
            referencedColumns: ["id", "school_id", "tahun"]
          },
        ]
      }
      schools: {
        Row: {
          alamat: string | null
          bendahara_nama: string | null
          bendahara_nip: string | null
          created_at: string
          id: string
          jumlah_siswa: number
          kepala_nama: string | null
          kepala_nip: string | null
          nama: string
          npsn: string | null
          tahun_anggaran: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alamat?: string | null
          bendahara_nama?: string | null
          bendahara_nip?: string | null
          created_at?: string
          id?: string
          jumlah_siswa?: number
          kepala_nama?: string | null
          kepala_nip?: string | null
          nama: string
          npsn?: string | null
          tahun_anggaran?: number
          updated_at?: string
        }
        Update: {
          alamat?: string | null
          bendahara_nama?: string | null
          bendahara_nip?: string | null
          created_at?: string
          id?: string
          jumlah_siswa?: number
          kepala_nama?: string | null
          kepala_nip?: string | null
          nama?: string
          npsn?: string | null
          tahun_anggaran?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_school_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _school_id: string
          _user_id: string
        }
        Returns: boolean
      }
      is_school_member: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "operator" | "kepala" | "bendahara" | "pengawas"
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
      app_role: ["operator", "kepala", "bendahara", "pengawas"],
    },
  },
} as const
