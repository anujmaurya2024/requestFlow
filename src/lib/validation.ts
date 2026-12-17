import { z } from "zod";
import { requestStatuses } from "./types";

export const requestStatusSchema = z.enum(requestStatuses);

export const createRequestSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(120, "Title must be 120 characters or fewer."),
  description: z.string().trim().min(10, "Description must be at least 10 characters.").max(2000, "Description must be 2,000 characters or fewer."),
}).strict();

export const requestIdSchema = z.string().uuid("Request ID must be a valid UUID.");

export const transitionSchema = z.object({
  action: z.enum(["submit", "approve", "reject", "cancel"]),
}).strict();

export const extractInputSchema = z.object({
  text: z.string().trim().min(10, "Enter at least 10 characters to extract request details.").max(4000, "Input must be 4,000 characters or fewer."),
}).strict();

export const extractedRequestSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
}).strict();

export const requestFilterSchema = requestStatusSchema;

export function validationDetails(error: z.ZodError) {
  return error.issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
}
