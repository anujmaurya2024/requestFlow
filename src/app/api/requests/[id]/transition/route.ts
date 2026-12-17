import { getAuthContext } from "@/lib/auth";
import { errorResponse, hasSameOrigin, parseJson, successResponse, zodDetails } from "@/lib/api";
import { requestIdSchema, transitionSchema } from "@/lib/validation";
import { toRequestItem, type RequestRecord } from "@/lib/types";
import { validateTransition, WorkflowError } from "@/lib/workflow";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasSameOrigin(request)) return errorResponse("INVALID_ORIGIN", "This request could not be verified.", 403);
  const auth = await getAuthContext();
  if (!auth.ok) return authError(auth.reason);

  const { id } = await context.params;
  const parsedId = requestIdSchema.safeParse(id);
  if (!parsedId.success) return errorResponse("VALIDATION_ERROR", "Request ID must be a valid UUID.", 400);
  const body = await parseJson(request);
  if (!body.ok) return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  const parsedBody = transitionSchema.safeParse(body.value);
  if (!parsedBody.success) return errorResponse("VALIDATION_ERROR", "Choose a supported request action.", 400, zodDetails(parsedBody.error));

  const { data: current, error: loadError } = await auth.context.supabase
    .from("requests")
    .select("id, title, description, status, created_by, created_at, updated_at")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (loadError) return errorResponse("DATABASE_ERROR", "The request could not be loaded.", 500);
  if (!current) return errorResponse("NOT_FOUND", "Request not found.", 404);

  try {
    validateTransition({
      currentStatus: current.status,
      action: parsedBody.data.action,
      role: auth.context.profile.role,
      isOwner: current.created_by === auth.context.user.id,
    });
  } catch (error) {
    if (error instanceof WorkflowError) {
      return errorResponse(error.code, error.message, error.code === "FORBIDDEN" ? 403 : 409);
    }
    return errorResponse("INTERNAL_ERROR", "The request could not be updated.", 500);
  }

  const { data, error } = await auth.context.supabase.rpc("transition_request", {
    p_request_id: parsedId.data,
    p_action: parsedBody.data.action,
  });
  if (error) {
    if (error.code === "42501") return errorResponse("FORBIDDEN", "You are not allowed to perform this action.", 403);
    if (error.code === "40001") return errorResponse("INVALID_TRANSITION", error.message, 409);
    if (error.code === "P0002") return errorResponse("NOT_FOUND", "Request not found.", 404);
    return errorResponse("DATABASE_ERROR", "The request could not be updated.", 500);
  }
  const updated = data[0];
  if (!updated) return errorResponse("INVALID_TRANSITION", "The request changed before this action completed. Refresh and try again.", 409);
  return successResponse(toRequestItem(updated as RequestRecord));
}

function authError(reason: "configuration" | "unauthenticated" | "profile" | "database") {
  if (reason === "configuration") return errorResponse("CONFIGURATION_ERROR", "Supabase is not configured. Add the required environment variables.", 503);
  if (reason === "unauthenticated") return errorResponse("UNAUTHENTICATED", "Sign in to continue.", 401);
  if (reason === "profile") return errorResponse("PROFILE_REQUIRED", "Your account does not have an application profile.", 403);
  return errorResponse("DATABASE_ERROR", "Your account could not be verified.", 500);
}
