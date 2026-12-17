export const requestStatuses = [
  "draft",
  "submitted",
  "approved",
  "rejected",
  "cancelled",
] as const;

export type RequestStatus = (typeof requestStatuses)[number];
export type UserRole = "creator" | "reviewer";
export type TransitionAction = "submit" | "approve" | "reject" | "cancel";

export type RequestRecord = {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type RequestItem = {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export function toRequestItem(row: RequestRecord): RequestItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
