import type { UserRole } from "./types";
import { WorkflowError } from "./workflow";

export function authorizeRequestCreation(role: UserRole) {
  if (role !== "creator") throw new WorkflowError("FORBIDDEN", "Only Creators can create requests.");
}
