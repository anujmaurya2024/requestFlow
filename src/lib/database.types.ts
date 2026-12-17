import type { RequestStatus, UserRole } from "./types";

type ProfileRow = { id: string; role: UserRole; created_at: string };
type RequestRow = {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: { id: string; role?: UserRole; created_at?: string };
        Update: { id?: string; role?: UserRole; created_at?: string };
        Relationships: [];
      };
      requests: {
        Row: RequestRow;
        Insert: {
          id?: string;
          title: string;
          description: string;
          status?: RequestStatus;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<RequestRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      transition_request: {
        Args: { p_request_id: string; p_action: string };
        Returns: RequestRow[];
      };
    };
    Enums: {
      user_role: UserRole;
      request_status: RequestStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
