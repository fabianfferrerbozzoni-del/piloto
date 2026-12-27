export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      appointments: {
        Row: {
          appointment_date: string;
          created_at: string;
          customer_id: string | null;
          end_time: string;
          id: string;
          notes: string | null;
          professional_id: string | null;
          restaurant_id: string;
          service_id: string | null;
          source: string;
          start_time: string;
          status: string;
        };
        Insert: {
          appointment_date: string;
          created_at?: string;
          customer_id?: string | null;
          end_time: string;
          id?: string;
          notes?: string | null;
          professional_id?: string | null;
          restaurant_id: string;
          service_id?: string | null;
          source?: string;
          start_time: string;
          status?: string;
        };
        Update: {
          appointment_date?: string;
          created_at?: string;
          customer_id?: string | null;
          end_time?: string;
          id?: string;
          notes?: string | null;
          professional_id?: string | null;
          restaurant_id?: string;
          service_id?: string | null;
          source?: string;
          start_time?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_professional_id_fkey";
            columns: ["professional_id"];
            isOneToOne: false;
            referencedRelation: "professionals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          name: string;
          notes: string;
          phone: string | null;
          restaurant_id: string;
        };
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name: string;
          notes?: string;
          phone?: string | null;
          restaurant_id: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name?: string;
          notes?: string;
          phone?: string | null;
          restaurant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      opening_hours: {
        Row: {
          closed: boolean;
          closes_at: string;
          created_at: string;
          id: string;
          opens_at: string;
          restaurant_id: string;
          weekday: number;
        };
        Insert: {
          closed?: boolean;
          closes_at: string;
          created_at?: string;
          id?: string;
          opens_at: string;
          restaurant_id: string;
          weekday: number;
        };
        Update: {
          closed?: boolean;
          closes_at?: string;
          created_at?: string;
          id?: string;
          opens_at?: string;
          restaurant_id?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: "opening_hours_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      professionals: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          name: string;
          restaurant_id: string;
          sort_order: number;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name: string;
          restaurant_id: string;
          sort_order?: number;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name?: string;
          restaurant_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "professionals_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      reservation_tables: {
        Row: {
          created_at: string;
          end_time: string;
          id: string;
          reservation_date: string;
          reservation_id: string;
          start_time: string;
          status: string;
          table_id: string;
        };
        Insert: {
          created_at?: string;
          end_time: string;
          id?: string;
          reservation_date: string;
          reservation_id: string;
          start_time: string;
          status: string;
          table_id: string;
        };
        Update: {
          created_at?: string;
          end_time?: string;
          id?: string;
          reservation_date?: string;
          reservation_id?: string;
          start_time?: string;
          status?: string;
          table_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reservation_tables_reservation_id_fkey";
            columns: ["reservation_id"];
            isOneToOne: false;
            referencedRelation: "reservations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reservation_tables_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "tables";
            referencedColumns: ["id"];
          },
        ];
      };
      reservations: {
        Row: {
          created_at: string;
          customer_id: string | null;
          end_time: string;
          id: string;
          notes: string | null;
          party_size: number;
          reservation_date: string;
          restaurant_id: string;
          source: string;
          start_time: string;
          status: string;
          table_id: string | null;
        };
        Insert: {
          created_at?: string;
          customer_id?: string | null;
          end_time: string;
          id?: string;
          notes?: string | null;
          party_size: number;
          reservation_date: string;
          restaurant_id: string;
          source?: string;
          start_time: string;
          status?: string;
          table_id?: string | null;
        };
        Update: {
          created_at?: string;
          customer_id?: string | null;
          end_time?: string;
          id?: string;
          notes?: string | null;
          party_size?: number;
          reservation_date?: string;
          restaurant_id?: string;
          source?: string;
          start_time?: string;
          status?: string;
          table_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reservations_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reservations_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reservations_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "tables";
            referencedColumns: ["id"];
          },
        ];
      };
      restaurant_members: {
        Row: {
          created_at: string;
          id: string;
          restaurant_id: string;
          role: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          restaurant_id: string;
          role?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          restaurant_id?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "restaurant_members_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      restaurants: {
        Row: {
          address: string | null;
          created_at: string;
          default_duration_min: number;
          email: string | null;
          id: string;
          name: string;
          niche: string;
          phone: string | null;
          timezone: string;
        };
        Insert: {
          address?: string | null;
          created_at?: string;
          default_duration_min?: number;
          email?: string | null;
          id?: string;
          name: string;
          niche?: string;
          phone?: string | null;
          timezone?: string;
        };
        Update: {
          address?: string | null;
          created_at?: string;
          default_duration_min?: number;
          email?: string | null;
          id?: string;
          name?: string;
          niche?: string;
          phone?: string | null;
          timezone?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          active: boolean;
          created_at: string;
          duration_min: number;
          id: string;
          name: string;
          price_cents: number | null;
          restaurant_id: string;
          sort_order: number;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          duration_min?: number;
          id?: string;
          name: string;
          price_cents?: number | null;
          restaurant_id: string;
          sort_order?: number;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          duration_min?: number;
          id?: string;
          name?: string;
          price_cents?: number | null;
          restaurant_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "services_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      tables: {
        Row: {
          active: boolean;
          capacity: number;
          created_at: string;
          id: string;
          name: string;
          restaurant_id: string;
          shape: string;
          zone_id: string | null;
        };
        Insert: {
          active?: boolean;
          capacity: number;
          created_at?: string;
          id?: string;
          name: string;
          restaurant_id: string;
          shape?: string;
          zone_id?: string | null;
        };
        Update: {
          active?: boolean;
          capacity?: number;
          created_at?: string;
          id?: string;
          name?: string;
          restaurant_id?: string;
          shape?: string;
          zone_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tables_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tables_zone_id_fkey";
            columns: ["zone_id"];
            isOneToOne: false;
            referencedRelation: "zones";
            referencedColumns: ["id"];
          },
        ];
      };
      zones: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          restaurant_id: string;
          sort_order: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          restaurant_id: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          restaurant_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "zones_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_member_by_email: {
        Args: { _email: string; _restaurant: string; _role?: string };
        Returns: string;
      };
      create_business: {
        Args: {
          _address?: string;
          _email?: string;
          _name: string;
          _niche?: string;
          _phone?: string;
          _timezone?: string;
        };
        Returns: string;
      };
      create_restaurant: {
        Args: {
          _address?: string;
          _email?: string;
          _name: string;
          _phone?: string;
          _timezone?: string;
        };
        Returns: string;
      };
      is_restaurant_admin: {
        Args: { target_restaurant: string };
        Returns: boolean;
      };
      is_restaurant_member: {
        Args: { target_restaurant: string };
        Returns: boolean;
      };
      list_restaurant_team: {
        Args: { _restaurant: string };
        Returns: {
          created_at: string;
          email: string;
          last_sign_in_at: string;
          member_id: string;
          role: string;
          user_id: string;
        }[];
      };
      remove_member: { Args: { _member: string }; Returns: undefined };
      replace_opening_hours: {
        Args: { _hours: Json; _restaurant: string };
        Returns: undefined;
      };
      set_member_role: {
        Args: { _member: string; _role: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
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
    Enums: {},
  },
} as const;
