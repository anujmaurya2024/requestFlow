import { describe, expect, it } from "vitest";
import { validateTransition, WorkflowError } from "./workflow";
import type { RequestStatus, TransitionAction } from "./types";

const allowed: { status: RequestStatus; action: TransitionAction; next: RequestStatus }[] = [
  { status: "draft", action: "submit", next: "submitted" },
  { status: "draft", action: "cancel", next: "cancelled" },
  { status: "submitted", action: "approve", next: "approved" },
  { status: "submitted", action: "reject", next: "rejected" },
  { status: "submitted", action: "cancel", next: "cancelled" },
  { status: "rejected", action: "cancel", next: "cancelled" },
];
const allStatuses: RequestStatus[] = ["draft", "submitted", "approved", "rejected", "cancelled"];
const allActions: TransitionAction[] = ["submit", "approve", "reject", "cancel"];
const disallowed = allStatuses.flatMap((status) => allActions.map((action) => ({ status, action })))
  .filter(({ status, action }) => !allowed.some((rule) => rule.status === status && rule.action === action));

describe("request workflow", () => {
  it.each(allowed)("allows $status to $next", ({ status, action, next }) => {
    const role = action === "submit" || action === "cancel" ? "creator" : "reviewer";
    expect(validateTransition({ currentStatus: status, action, role, isOwner: true })).toBe(next);
  });

  it.each(disallowed)("rejects every unlisted transition from $status using $action", ({ status, action }) => {
    const role = action === "submit" || action === "cancel" ? "creator" : "reviewer";
    expect(() => validateTransition({ currentStatus: status, action, role, isOwner: true }))
      .toThrowError(expect.objectContaining({ code: "INVALID_TRANSITION" }));
  });

  it.each([
    ["approved", "cancel"],
    ["cancelled", "submit"],
    ["draft", "approve"],
    ["draft", "reject"],
    ["submitted", "submit"],
    ["approved", "submit"],
    ["rejected", "submit"],
    ["cancelled", "approve"],
    ["cancelled", "reject"],
  ] as const)("rejects %s to %s", (status, action) => {
    const role = action === "submit" || action === "cancel" ? "creator" : "reviewer";
    expect(() => validateTransition({ currentStatus: status, action, role, isOwner: true })).toThrowError(WorkflowError);
  });

  it("blocks Creators from approval and Reviewers from submission", () => {
    expect(() => validateTransition({ currentStatus: "submitted", action: "approve", role: "creator", isOwner: true }))
      .toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
    expect(() => validateTransition({ currentStatus: "draft", action: "submit", role: "reviewer", isOwner: true }))
      .toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
  });

  it("blocks a Creator from changing another Creator's request", () => {
    expect(() => validateTransition({ currentStatus: "draft", action: "submit", role: "creator", isOwner: false }))
      .toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
  });

  it("separates a role failure from an invalid state", () => {
    try {
      validateTransition({ currentStatus: "draft", action: "approve", role: "creator", isOwner: true });
      throw new Error("Expected the operation to fail.");
    } catch (error) {
      expect(error).toBeInstanceOf(WorkflowError);
      expect((error as WorkflowError).code).toBe("FORBIDDEN");
    }
    try {
      validateTransition({ currentStatus: "draft", action: "approve", role: "reviewer", isOwner: true });
      throw new Error("Expected the operation to fail.");
    } catch (error) {
      expect(error).toBeInstanceOf(WorkflowError);
      expect((error as WorkflowError).code).toBe("INVALID_TRANSITION");
    }
  });
});
