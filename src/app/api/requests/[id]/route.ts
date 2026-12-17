import { getAuthContext } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/api";
import { requestIdSchema } from "@/lib/validation";
import { toRequestItem, type RequestRecord } from "@/lib/types";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth.ok) return authError(auth.reason);

  const { id } = await context.params;
  const parsedId = requestIdSchema.safeParse(id);
  if (!parsedId.success) return errorResponse("VALIDATION_ERROR", "Request ID must be a valid UUID.", 400);

  const { data, error } = await auth.context.supabase
    .from("requests")
    .select("id, title, description, status, created_by, created_at, updated_at")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (error) return errorResponse("DATABASE_ERROR", "The request could not be loaded.", 500);
  if (!data) return errorResponse("NOT_FOUND", "Request not found.", 404);
  return successResponse(toRequestItem(data as RequestRecord));
}

function authError(reason: "configuration" | "unauthenticated" | "profile" | "database") {
  if (reason === "configuration") return errorResponse("CONFIGURATION_ERROR", "Supabase is not configured. Add the required environment variables.", 503);
  if (reason === "unauthenticated") return errorResponse("UNAUTHENTICATED", "Sign in to continue.", 401);
  if (reason === "profile") return errorResponse("PROFILE_REQUIRED", "Your account does not have an application profile.", 403);
  return errorResponse("DATABASE_ERROR", "Your account could not be verified.", 500);
}
