export type ApiErrorDetails = { field: string; message: string }[];
export type ApiEnvelope<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string; details?: ApiErrorDetails } };

export class ApiClientError extends Error {
  constructor(message: string, public readonly code: string, public readonly details?: ApiErrorDetails) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...init, cache: "no-store", credentials: "same-origin" });
  let result: ApiEnvelope<T>;
  try {
    result = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new ApiClientError("The server returned an unreadable response.", "INVALID_RESPONSE");
  }
  if (!response.ok || !result.success) {
    if (!result.success) throw new ApiClientError(result.error.message, result.error.code, result.error.details);
    throw new ApiClientError("The request could not be completed.", "REQUEST_FAILED");
  }
  return result.data;
}
