import { getAuthContext } from "@/lib/auth";
import { errorResponse, hasSameOrigin, parseJson, successResponse, zodDetails } from "@/lib/api";
import { createRequestSchema, requestFilterSchema } from "@/lib/validation";
import { toRequestItem, type RequestRecord } from "@/lib/types";
import { authorizeRequestCreation } from "@/lib/authorization";
import { WorkflowError } from "@/lib/workflow";

export async function GET(request: Request) {
  const auth = await getAuthContext();
  if (!auth.ok) return authError(auth.reason);

  const url = new URL(request.url);
  const filter = url.searchParams.get("status");
  if (url.searchParams.has("status") && (!filter || !requestFilterSchema.safeParse(filter).success)) {
    return errorResponse("VALIDATION_ERROR", "The status filter is invalid.", 400, [{ field: "status", message: "Choose a supported request status." }]);
  }

  let query = auth.context.supabase.from("requests").select("id, title, description, status, created_by, created_at, updated_at").order("created_at", { ascending: false });
  if (auth.context.profile.role === "creator") query = query.eq("created_by", auth.context.user.id);
  if (filter) query = query.eq("status", filter as RequestRecord["status"]);

  const { data, error } = await query;
  if (error) return errorResponse("DATABASE_ERROR", "Requests could not be loaded.", 500);
  return successResponse(data.map((row) => toRequestItem(row as RequestRecord)));
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await getAuthContext();
  if (!auth.ok) return authError(auth.reason);
  try {
    authorizeRequestCreation(auth.context.profile.role);
  } catch (error) {
    if (error instanceof WorkflowError) return errorResponse(error.code, error.message, 403);
    return errorResponse("INTERNAL_ERROR", "The request could not be created.", 500);
  }

  const body = await parseJson(request);
  if (!body.ok) return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  const parsed = createRequestSchema.safeParse(body.value);
  if (!parsed.success) return errorResponse("VALIDATION_ERROR", "Check the request fields and try again.", 400, zodDetails(parsed.error));

  const { data, error } = await auth.context.supabase
    .from("requests")
    .insert({ ...parsed.data, created_by: auth.context.user.id })
    .select("id, title, description, status, created_by, created_at, updated_at")
    .single();
  if (error || !data) return errorResponse("DATABASE_ERROR", "The request could not be saved.", 500);
  return successResponse(toRequestItem(data as RequestRecord), 201);
}

function authError(reason: "configuration" | "unauthenticated" | "profile" | "database") {
  if (reason === "configuration") return errorResponse("CONFIGURATION_ERROR", "Supabase is not configured. Add the required environment variables.", 503);
  if (reason === "unauthenticated") return errorResponse("UNAUTHENTICATED", "Sign in to continue.", 401);
  if (reason === "profile") return errorResponse("PROFILE_REQUIRED", "Your account does not have an application profile.", 403);
  return errorResponse("DATABASE_ERROR", "Your account could not be verified.", 500);
}

function requireSameOrigin(request: Request) {
  return hasSameOrigin(request) ? null : errorResponse("INVALID_ORIGIN", "This request could not be verified.", 403);
}
