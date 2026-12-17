import { describe, expect, it } from "vitest";
import {
  createRequestSchema,
  extractedRequestSchema,
  extractInputSchema,
  requestIdSchema,
  transitionSchema,
} from "./validation";

describe("request input validation", () => {
  it("accepts valid request fields and trims whitespace", () => {
    expect(createRequestSchema.parse({ title: "  New laptop  ", description: "  A laptop is required for the project team.  " }))
      .toEqual({ title: "New laptop", description: "A laptop is required for the project team." });
  });

  it.each([
    [{ description: "A suitable project request." }],
    [{ title: "A valid title" }],
    [{ title: " ", description: " " }],
    [{ title: "ab", description: "short" }],
    [{ title: "a".repeat(121), description: "A sufficiently long description." }],
    [{ title: "Valid title", description: "a".repeat(2001) }],
    [{ title: "Valid title", description: "A sufficiently long description.", role: "reviewer" }],
  ])("rejects invalid or unsupported request fields", (value) => {
    expect(createRequestSchema.safeParse(value).success).toBe(false);
  });

  it("validates UUIDs and transition actions", () => {
    expect(requestIdSchema.safeParse("00000000-0000-4000-8000-000000000001").success).toBe(true);
    expect(requestIdSchema.safeParse("not-an-id").success).toBe(false);
    expect(transitionSchema.safeParse({ action: "approve" }).success).toBe(true);
    expect(transitionSchema.safeParse({ action: "set-status", status: "approved" }).success).toBe(false);
  });

  it("limits extraction input and validates structured output", () => {
    expect(extractInputSchema.safeParse({ text: "Please request four developer licenses." }).success).toBe(true);
    expect(extractInputSchema.safeParse({ text: "too short" }).success).toBe(false);
    expect(extractInputSchema.safeParse({ text: "x".repeat(4001) }).success).toBe(false);
    expect(extractedRequestSchema.safeParse({ title: "License request", description: "Four licenses are needed for the team." }).success).toBe(true);
    expect(extractedRequestSchema.safeParse({ title: "x", description: "short" }).success).toBe(false);
    expect(extractedRequestSchema.safeParse({ title: "License request", description: "A valid description.", status: "approved" }).success).toBe(false);
  });
});
