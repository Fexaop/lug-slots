export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/** Matches your existing tables — no group columns. */
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string | null;
          role: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          role?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          role?: string;
        };
        Relationships: [];
      };
      applicants: {
        Row: {
          id: number;
          created_at: string | null;
          name: string;
          email: string;
          regno: string;
          contact: string;
          dep: string;
          formdata: Json | null;
          selected: boolean | null;
          shortlisted: boolean | null;
          slot: number | null;
        };
        Insert: {
          id?: number;
          created_at?: string | null;
          name: string;
          email: string;
          regno: string;
          contact: string;
          dep: string;
          formdata?: Json | null;
          selected?: boolean | null;
          shortlisted?: boolean | null;
          slot?: number | null;
        };
        Update: {
          id?: number;
          created_at?: string | null;
          name?: string;
          email?: string;
          regno?: string;
          contact?: string;
          dep?: string;
          formdata?: Json | null;
          selected?: boolean | null;
          shortlisted?: boolean | null;
          slot?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "applicants_slot_fkey";
            columns: ["slot"];
            isOneToOne: false;
            referencedRelation: "slots";
            referencedColumns: ["id"];
          },
        ];
      };
      slots: {
        Row: {
          id: number;
          dep: string;
          timing: string;
          capacity: number;
        };
        Insert: {
          id?: number;
          dep: string;
          timing: string;
          capacity?: number;
        };
        Update: {
          id?: number;
          dep?: string;
          timing?: string;
          capacity?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_panelist: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Applicant = Database["public"]["Tables"]["applicants"]["Row"];
export type Slot = Database["public"]["Tables"]["slots"]["Row"];
