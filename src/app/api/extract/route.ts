import { getAuthContext } from "@/lib/auth";
import { errorResponse, hasSameOrigin, parseJson, successResponse, zodDetails } from "@/lib/api";
import { extractInputSchema } from "@/lib/validation";
import { extractRequestDetails, ExtractionError } from "@/lib/llm";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return errorResponse("INVALID_ORIGIN", "This request could not be verified.", 403);
  const auth = await getAuthContext();
  if (!auth.ok) {
    if (auth.reason === "configuration") return errorResponse("CONFIGURATION_ERROR", "Supabase is not configured. Add the required environment variables.", 503);
    if (auth.reason === "unauthenticated") return errorResponse("UNAUTHENTICATED", "Sign in to continue.", 401);
    if (auth.reason === "profile") return errorResponse("PROFILE_REQUIRED", "Your account does not have an application profile.", 403);
    return errorResponse("DATABASE_ERROR", "Your account could not be verified.", 500);
  }
  if (auth.context.profile.role !== "creator") return errorResponse("FORBIDDEN", "Only Creators can extract request details.", 403);

  const body = await parseJson(request);
  if (!body.ok) return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  const input = extractInputSchema.safeParse(body.value);
  if (!input.success) return errorResponse("VALIDATION_ERROR", "Check the input text and try again.", 400, zodDetails(input.error));

  try {
    return successResponse(await extractRequestDetails(input.data.text));
  } catch (error) {
    if (error instanceof ExtractionError) {
      if (error.kind === "configuration") return errorResponse("LLM_UNAVAILABLE", "Structured extraction is not configured. You can still create a request manually.", 503);
      if (error.kind === "timeout") return errorResponse("LLM_TIMEOUT", "Extraction took too long. Try again or enter the request manually.", 504);
      if (error.kind === "billing_required") {
        return errorResponse(
          "LLM_BILLING_REQUIRED",
          "This Gemini API project is not eligible for free-tier access. Use a project with Gemini API access, or enable paid billing in Google AI Studio. Paid API usage may incur charges. You can still create the request manually.",
          503,
        );
      }
      if (error.kind === "access") {
        return errorResponse(
          "LLM_ACCESS_ERROR",
          "Groq rejected the configured API key or account access. Check the GROQ_API_KEY and Groq account settings. You can still create the request manually.",
          503,
        );
      }
      if (error.kind === "invalid_output") return errorResponse("LLM_INVALID_OUTPUT", "The extraction result could not be validated. Try again or enter the request manually.", 502);
      return errorResponse("LLM_PROVIDER_ERROR", "The extraction service is unavailable. Try again or enter the request manually.", 502);
    }
    return errorResponse("INTERNAL_ERROR", "The extraction service is unavailable. Try again or enter the request manually.", 500);
  }
}
