import { describe, expect, it } from "vitest";
import { authorizeRequestCreation } from "./authorization";
import { WorkflowError } from "./workflow";
import { createRequestSchema } from "./validation";

describe("request authorization", () => {
  it("allows a Creator to create a draft", () => {
    expect(() => authorizeRequestCreation("creator")).not.toThrow();
  });

  it("does not allow a Reviewer to create requests", () => {
    expect(() => authorizeRequestCreation("reviewer")).toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
  });

  it("does not accept client-supplied role or ownership values as request fields", () => {
    expect(createRequestSchema.safeParse({
      title: "License request",
      description: "A license is required for the project team.",
      role: "reviewer",
      createdBy: "00000000-0000-4000-8000-000000000001",
    }).success).toBe(false);
    expect(() => authorizeRequestCreation("reviewer")).toThrowError(WorkflowError);
  });
});
