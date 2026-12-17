import type { RequestStatus, TransitionAction, UserRole } from "./types";

export type WorkflowErrorCode = "FORBIDDEN" | "INVALID_TRANSITION";

export class WorkflowError extends Error {
  constructor(public readonly code: WorkflowErrorCode, message: string) {
    super(message);
    this.name = "WorkflowError";
  }
}

const transitions: Record<TransitionAction, { from: RequestStatus[]; to: RequestStatus; role: UserRole }> = {
  submit: { from: ["draft"], to: "submitted", role: "creator" },
  approve: { from: ["submitted"], to: "approved", role: "reviewer" },
  reject: { from: ["submitted"], to: "rejected", role: "reviewer" },
  cancel: { from: ["draft", "submitted", "rejected"], to: "cancelled", role: "creator" },
};

export function validateTransition(input: {
  currentStatus: RequestStatus;
  action: TransitionAction;
  role: UserRole;
  isOwner: boolean;
}): RequestStatus {
  const transition = transitions[input.action];
  if (input.role !== transition.role || (transition.role === "creator" && !input.isOwner)) {
    throw new WorkflowError("FORBIDDEN", "You are not allowed to perform this action on this request.");
  }
  if (!transition.from.includes(input.currentStatus)) {
    const verb = { submit: "submitted", approve: "approved", reject: "rejected", cancel: "cancelled" }[input.action];
    throw new WorkflowError("INVALID_TRANSITION", `A ${input.currentStatus} request cannot be ${verb}.`);
  }
  return transition.to;
}
