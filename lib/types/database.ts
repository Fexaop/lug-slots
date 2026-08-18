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
          created_at: string | null;
        };
        Insert: {
          id: string;
          email?: string | null;
          role?: string;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string | null;
          role?: string;
          created_at?: string | null;
        };
        Relationships: [];
      };
      staff_emails: {
        Row: {
          email: string;
          role: string;
          created_at: string | null;
          created_by: string | null;
        };
        Insert: {
          email: string;
          role: string;
          created_at?: string | null;
          created_by?: string | null;
        };
        Update: {
          email?: string;
          role?: string;
          created_at?: string | null;
          created_by?: string | null;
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
          shortlisted_by: string | null;
          shortlisted_by_email: string | null;
          shortlisted_at: string | null;
          selected_by: string | null;
          selected_by_email: string | null;
          selected_at: string | null;
        };
        Insert: {
          id?: number;
          created_at?: string | null;
          name: string;
          email: string;
          regno?: string;
          contact?: string;
          dep?: string;
          formdata?: Json | null;
          selected?: boolean | null;
          shortlisted?: boolean | null;
          slot?: number | null;
          shortlisted_by?: string | null;
          shortlisted_by_email?: string | null;
          shortlisted_at?: string | null;
          selected_by?: string | null;
          selected_by_email?: string | null;
          selected_at?: string | null;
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
          shortlisted_by?: string | null;
          shortlisted_by_email?: string | null;
          shortlisted_at?: string | null;
          selected_by?: string | null;
          selected_by_email?: string | null;
          selected_at?: string | null;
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
      applicant_notes: {
        Row: {
          id: number;
          applicant_id: number;
          author_id: string | null;
          author_email: string | null;
          content: string;
          created_at: string;
          updated_at: string | null;
        };
        Insert: {
          id?: number;
          applicant_id: number;
          author_id?: string | null;
          author_email?: string | null;
          content: string;
          created_at?: string;
          updated_at?: string | null;
        };
        Update: {
          id?: number;
          applicant_id?: number;
          author_id?: string | null;
          author_email?: string | null;
          content?: string;
          created_at?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "applicant_notes_applicant_id_fkey";
            columns: ["applicant_id"];
            isOneToOne: false;
            referencedRelation: "applicants";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_panelist: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_staff: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      current_user_role: {
        Args: Record<string, never>;
        Returns: string;
      };
      has_any_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      bookslot: {
        Args: { slot_id: number; applicant: number };
        Returns: boolean;
      };
      claim_staff_role: {
        Args: Record<string, never>;
        Returns: string;
      };
      jwt_email: {
        Args: Record<string, never>;
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Applicant = Database["public"]["Tables"]["applicants"]["Row"];
export type Slot = Database["public"]["Tables"]["slots"]["Row"];
export type ApplicantNote =
  Database["public"]["Tables"]["applicant_notes"]["Row"];
export type AppUser = Database["public"]["Tables"]["users"]["Row"];
export type StaffEmail = Database["public"]["Tables"]["staff_emails"]["Row"];

export const APPLICANT_COLUMNS =
  "id, created_at, name, email, regno, contact, dep, formdata, selected, shortlisted, slot, shortlisted_by, shortlisted_by_email, shortlisted_at, selected_by, selected_by_email, selected_at";
